import { assertIsSignature, type Signature } from '@solana/kit';

import { ApiError } from '../api';
import type { ServerConfig } from '../config';
import { getRpc } from './connection';
import { resolveTreasuryAddress } from './treasury';

const MAX_DEPOSIT_AGE_SECONDS = 7 * 24 * 60 * 60;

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
					info?: { source?: string; destination?: string; lamports?: number | bigint | string };
				};
			}[];
		};
	};
}

export function sumTreasuryTransfers(
	tx: ParsedTransactionLike,
	sender: string,
	treasury: string
): number {
	let total = 0;
	for (const instruction of tx.transaction.message.instructions) {
		if (instruction.program !== 'system') continue;
		const parsed = instruction.parsed;
		if (parsed?.type !== 'transfer') continue;
		if (parsed.info?.source !== sender || parsed.info?.destination !== treasury) continue;
		const lamports = Number(parsed.info.lamports ?? 0);
		if (Number.isFinite(lamports) && lamports > 0) total += lamports;
	}
	return total;
}

export interface VerifiedDeposit {
	lamports: number;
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
	let verifiedSignature: Signature;
	try {
		assertIsSignature(signature);
		verifiedSignature = signature;
	} catch {
		throw new ApiError(400, 'That is not a valid Solana transaction signature');
	}

	let tx;
	try {
		tx = await getRpc(config)
			.getTransaction(verifiedSignature, {
				commitment: 'confirmed',
				encoding: 'jsonParsed',
				maxSupportedTransactionVersion: 1
			})
			.send();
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

	const lamports = sumTreasuryTransfers(tx, sender, treasury);
	if (lamports <= 0) {
		throw new ApiError(
			400,
			'No SOL transfer to the ROLL INU treasury was found in that transaction'
		);
	}

	const blockTime = tx.blockTime === null ? null : Number(tx.blockTime);
	if (blockTime && Math.floor(Date.now() / 1000) - blockTime > MAX_DEPOSIT_AGE_SECONDS) {
		throw new ApiError(400, 'That deposit is more than 7 days old');
	}

	return { lamports, blockTime };
}
