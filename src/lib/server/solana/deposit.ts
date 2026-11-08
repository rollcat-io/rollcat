import { assertIsSignature, type Signature } from '@solana/kit';

import { TOKEN_2022_PROGRAM_ID } from '#lib/solana/token';

import { ApiError } from '../api';
import type { ServerConfig } from '../config';
import { getRpc, getTokenAccountInfo } from './connection';
import { resolveTreasuryAddress } from './treasury';

const MAX_DEPOSIT_AGE_SECONDS = 7 * 24 * 60 * 60;

interface ParsedTokenInstructionInfo {
	source?: string;
	destination?: string;
	authority?: string;
	mint?: string;
	amount?: number | bigint | string;
	tokenAmount?: { amount?: number | bigint | string; decimals?: number };
}

/** The subset of a `jsonParsed` transaction this module inspects. */
export interface ParsedTransactionLike {
	transaction: {
		message: {
			accountKeys: readonly { pubkey: string; signer: boolean }[];
			instructions: readonly {
				program?: string;
				programId?: string;
				parsed?: {
					type?: string;
					info?: ParsedTokenInstructionInfo;
				};
			}[];
		};
	};
	meta?: {
		err?: unknown;
		preTokenBalances?: readonly TokenBalanceLike[];
		postTokenBalances?: readonly TokenBalanceLike[];
	} | null;
	blockTime?: number | bigint | null;
}

interface TokenBalanceLike {
	accountIndex?: number;
	mint?: string;
	owner?: string;
	uiTokenAmount?: { amount?: string | number };
}

export interface TokenTransfer {
	source: string;
	destination: string;
	/** Null for the untyped `transfer` instruction; resolved from the token account. */
	mint: string | null;
	amount: number;
}

function isToken2022Program(instruction: { program?: string; programId?: string }): boolean {
	return (
		instruction.program === 'spl-token-2022' || instruction.programId === TOKEN_2022_PROGRAM_ID
	);
}

/** Extracts Token-2022 transfers, optionally filtered by mint. */
export function extractTokenTransfers(tx: ParsedTransactionLike, mint?: string): TokenTransfer[] {
	const transfers: TokenTransfer[] = [];
	for (const instruction of tx.transaction.message.instructions) {
		if (!isToken2022Program(instruction)) continue;
		const parsed = instruction.parsed;
		if (parsed?.type !== 'transfer' && parsed?.type !== 'transferChecked') continue;
		const info = parsed.info;
		const source = info?.source;
		const destination = info?.destination;
		if (!source || !destination) continue;
		const instructionMint = info?.mint ?? null;
		if (mint && instructionMint && instructionMint !== mint) continue;
		const rawAmount = info?.tokenAmount?.amount ?? info?.amount;
		const amount = Number(rawAmount ?? 0);
		if (!Number.isFinite(amount) || amount <= 0) continue;
		transfers.push({ source, destination, mint: instructionMint, amount });
	}
	return transfers;
}

/**
 * Sums the net increase of the treasury's token accounts from transaction meta.
 * This accounts for Token-2022 transfer fees, which can make the delivered
 * amount smaller than the amount encoded in the instruction.
 */
export function sumTreasuryTokenDelta(
	tx: ParsedTransactionLike,
	treasury: string,
	mint: string
): number {
	const pre = new Map<number, number>();
	for (const balance of tx.meta?.preTokenBalances ?? []) {
		if (balance.mint !== mint || balance.owner !== treasury) continue;
		if (typeof balance.accountIndex !== 'number') continue;
		pre.set(balance.accountIndex, Number(balance.uiTokenAmount?.amount ?? 0));
	}
	let delta = 0;
	for (const balance of tx.meta?.postTokenBalances ?? []) {
		if (balance.mint !== mint || balance.owner !== treasury) continue;
		if (typeof balance.accountIndex !== 'number') continue;
		const before = pre.get(balance.accountIndex) ?? 0;
		const after = Number(balance.uiTokenAmount?.amount ?? 0);
		if (!Number.isFinite(before) || !Number.isFinite(after)) continue;
		if (after > before) delta += after - before;
	}
	return delta;
}

export interface VerifiedDeposit {
	/** Amount credited to the player, in RINU base units. */
	amount: number;
	blockTime: number | null;
}

export async function verifyDepositTransaction(
	config: ServerConfig,
	signature: string,
	sender: string
): Promise<VerifiedDeposit> {
	const treasury = resolveTreasuryAddress(config);
	if (!treasury) {
		throw new ApiError(503, 'Treasury wallet is not configured');
	}
	if (!config.rinuMint) {
		throw new ApiError(503, 'The RINU mint is not configured');
	}
	let verifiedSignature: Signature;
	try {
		assertIsSignature(signature);
		verifiedSignature = signature;
	} catch {
		throw new ApiError(400, 'That is not a valid Solana transaction signature');
	}

	let tx: ParsedTransactionLike | null;
	try {
		tx = (await getRpc(config)
			.getTransaction(verifiedSignature, {
				commitment: 'confirmed',
				encoding: 'jsonParsed',
				maxSupportedTransactionVersion: 1
			})
			.send()) as ParsedTransactionLike | null;
	} catch (error) {
		console.error('deposit lookup failed', error);
		throw new ApiError(502, 'Could not reach Solana RPC. Try again in a moment.');
	}

	if (!tx) {
		throw new ApiError(404, 'Transaction not found yet. Wait a moment and try again.');
	}
	if (tx.meta?.err) {
		throw new ApiError(400, 'That transaction failed on-chain');
	}

	const signedBySender = tx.transaction.message.accountKeys.some(
		(key) => key.signer && key.pubkey === sender
	);
	if (!signedBySender) {
		throw new ApiError(400, 'This transaction was not signed by your connected wallet');
	}

	const transfers = extractTokenTransfers(tx, config.rinuMint);
	if (transfers.length === 0) {
		throw new ApiError(
			400,
			'No RINU token transfer to the ROLL INU treasury was found in that transaction'
		);
	}

	const tokenAccounts = [...new Set(transfers.flatMap((item) => [item.source, item.destination]))];
	const infos = await Promise.all(
		tokenAccounts.map(async (account) => getTokenAccountInfo(config, account))
	);
	const byAddress = new Map(
		infos.filter((info) => info !== null).map((info) => [info.address, info])
	);

	let instructionTotal = 0;
	for (const transfer of transfers) {
		const source = byAddress.get(transfer.source);
		const destination = byAddress.get(transfer.destination);
		if (!source || !destination) continue;
		if (source.owner !== sender) continue;
		if (destination.owner !== treasury) continue;
		if (destination.mint !== config.rinuMint) continue;
		if (source.mint !== config.rinuMint) continue;
		instructionTotal += transfer.amount;
	}

	if (instructionTotal <= 0) {
		throw new ApiError(
			400,
			'That transaction does not transfer RINU from your wallet to the treasury'
		);
	}

	// Prefer the observed treasury balance increase when the RPC exposes it.
	const delta = sumTreasuryTokenDelta(tx, treasury, config.rinuMint);
	const amount = delta > 0 ? Math.min(delta, instructionTotal) : instructionTotal;

	const blockTime = tx.blockTime == null ? null : Number(tx.blockTime);
	if (blockTime && Math.floor(Date.now() / 1000) - blockTime > MAX_DEPOSIT_AGE_SECONDS) {
		throw new ApiError(400, 'That deposit is more than 7 days old');
	}

	return { amount, blockTime };
}
