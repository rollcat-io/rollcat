import { Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import bs58 from 'bs58';

import { ApiError } from '../api';
import type { ServerConfig } from '../config';
import { getConnection, invalidateTreasuryBalance } from './connection';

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
