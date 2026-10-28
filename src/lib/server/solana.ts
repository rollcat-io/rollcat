import {
	Connection,
	Keypair,
	PublicKey,
	SystemProgram,
	Transaction,
	type ParsedTransactionWithMeta
} from '@solana/web3.js';
import bs58 from 'bs58';

import { ApiError } from './api';
import type { ServerConfig } from './config';

const balanceCache = new Map<string, { value: number | null; expires: number }>();
const BALANCE_TTL_MS = 15_000;
const MAX_DEPOSIT_AGE_SECONDS = 7 * 24 * 60 * 60;

export function getConnection(config: ServerConfig): Connection {
	return new Connection(config.rpcUrl, 'confirmed');
}

export function parseTreasuryKeypair(secret: string): Keypair | null {
	if (!secret) return null;
	try {
		let bytes: Uint8Array;
		if (secret.trim().startsWith('[')) {
			const parsed = JSON.parse(secret) as unknown;
			if (!Array.isArray(parsed)) return null;
			bytes = Uint8Array.from(parsed as number[]);
		} else {
			bytes = bs58.decode(secret.trim());
		}
		if (bytes.length !== 64) return null;
		return Keypair.fromSecretKey(bytes);
	} catch {
		return null;
	}
}

export function resolveTreasuryAddress(config: ServerConfig): string | null {
	if (config.treasuryAddress) {
		try {
			return new PublicKey(config.treasuryAddress).toBase58();
		} catch {
			return null;
		}
	}
	const keypair = parseTreasuryKeypair(config.treasuryPrivateKey);
	return keypair ? keypair.publicKey.toBase58() : null;
}

export function treasuryKeyMatchesAddress(config: ServerConfig): boolean | null {
	const keypair = parseTreasuryKeypair(config.treasuryPrivateKey);
	const address = resolveTreasuryAddress(config);
	if (!keypair || !address) return null;
	return keypair.publicKey.toBase58() === address;
}

export function invalidateTreasuryBalance(address?: string | null): void {
	if (address) balanceCache.delete(address);
	else balanceCache.clear();
}

export async function getSolanaBalance(
	config: ServerConfig,
	address: string
): Promise<number | null> {
	const cached = balanceCache.get(address);
	if (cached && cached.expires > Date.now()) return cached.value;

	let value: number | null;
	try {
		const response = await fetch(config.rpcUrl, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				jsonrpc: '2.0',
				id: 1,
				method: 'getBalance',
				params: [address, { commitment: 'confirmed' }]
			}),
			signal: AbortSignal.timeout(5000)
		});
		if (!response.ok) throw new Error(`RPC returned ${response.status}`);
		const payload = (await response.json()) as {
			result?: { value?: number };
			error?: { message?: string };
		};
		if (payload.error) throw new Error(payload.error.message ?? 'RPC error');
		if (typeof payload.result?.value !== 'number') throw new Error('RPC returned no balance');
		value = payload.result.value;
	} catch (error) {
		console.warn('solana balance lookup failed', error);
		value = null;
	}
	balanceCache.set(address, { value, expires: Date.now() + BALANCE_TTL_MS });
	return value;
}

export function sumTreasuryTransfers(
	tx: ParsedTransactionWithMeta,
	sender: string,
	treasury: string
): number {
	let total = 0;
	for (const instruction of tx.transaction.message.instructions) {
		if (!('parsed' in instruction) || instruction.program !== 'system') continue;
		const parsed = instruction.parsed as {
			type?: string;
			info?: { source?: string; destination?: string; lamports?: number };
		};
		if (parsed.type !== 'transfer') continue;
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
	try {
		if (bs58.decode(signature).length !== 64) throw new Error('bad signature');
	} catch {
		throw new ApiError(400, 'That is not a valid Solana transaction signature');
	}

	const connection = getConnection(config);
	let tx: ParsedTransactionWithMeta | null;
	try {
		tx = await connection.getParsedTransaction(signature, {
			commitment: 'confirmed',
			maxSupportedTransactionVersion: 0
		});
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
		(key) => key.signer && key.pubkey.toBase58() === sender
	);
	if (!signedBySender) {
		throw new ApiError(400, 'This transaction was not signed by your connected wallet');
	}

	const lamports = sumTreasuryTransfers(tx, sender, treasury);
	if (lamports <= 0) {
		throw new ApiError(400, 'No SOL transfer to the UPUPGO treasury was found in that transaction');
	}

	const blockTime = tx.blockTime ?? null;
	if (blockTime && Math.floor(Date.now() / 1000) - blockTime > MAX_DEPOSIT_AGE_SECONDS) {
		throw new ApiError(400, 'That deposit is more than 7 days old');
	}

	return { lamports, blockTime };
}

export interface WithdrawalBroadcast {
	signature: string;
	confirmed: boolean;
	failed: boolean;
}

export async function sendSolFromTreasury(
	config: ServerConfig,
	destination: string,
	lamports: number
): Promise<WithdrawalBroadcast> {
	const keypair = parseTreasuryKeypair(config.treasuryPrivateKey);
	if (!keypair) {
		throw new ApiError(503, 'Treasury signing key is not configured');
	}
	const configuredTreasury = resolveTreasuryAddress(config);
	if (configuredTreasury && configuredTreasury !== keypair.publicKey.toBase58()) {
		throw new ApiError(503, 'Treasury signing key does not match the deposit address');
	}
	let to: PublicKey;
	try {
		to = new PublicKey(destination);
	} catch {
		throw new ApiError(400, 'Invalid destination wallet');
	}

	const connection = getConnection(config);
	const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
	const transaction = new Transaction({
		feePayer: keypair.publicKey,
		recentBlockhash: blockhash
	}).add(
		SystemProgram.transfer({
			fromPubkey: keypair.publicKey,
			toPubkey: to,
			lamports
		})
	);
	transaction.sign(keypair);

	let signature: string;
	try {
		signature = await connection.sendRawTransaction(transaction.serialize(), {
			skipPreflight: false,
			maxRetries: 3
		});
	} catch (error) {
		console.error('withdrawal broadcast failed', error);
		throw new ApiError(502, 'The withdrawal could not be broadcast');
	}

	invalidateTreasuryBalance(keypair.publicKey.toBase58());

	let confirmed = false;
	let failed = false;
	try {
		const confirmation = await connection.confirmTransaction(
			{ signature, blockhash, lastValidBlockHeight },
			'confirmed'
		);
		confirmed = true;
		failed = Boolean(confirmation.value.err);
	} catch (error) {
		// The transaction was broadcast. We deliberately do not auto-refund here:
		// a confirmation timeout can still land on-chain, and refunding would let
		// the user withdraw twice.
		console.warn('withdrawal confirmation timed out', signature, error);
	}

	return { signature, confirmed, failed };
}
