import {
	appendTransactionMessageInstructions,
	address,
	createKeyPairSignerFromBytes,
	createTransactionMessage,
	getBase64EncodedWireTransaction,
	getSignatureFromTransaction,
	isAddress,
	pipe,
	setTransactionMessageFeePayerSigner,
	setTransactionMessageLifetimeUsingBlockhash,
	signTransactionMessageWithSigners,
	type Signature
} from '@solana/kit';
import bs58 from 'bs58';
import nacl from 'tweetnacl';

import {
	findAssociatedTokenAddress,
	getCreateAssociatedTokenIdempotentInstruction,
	getTransferCheckedInstruction
} from '#lib/solana/token';

import { ApiError } from '../api';
import type { ServerConfig } from '../config';
import { getRpc, invalidateTreasuryBalance, listTokenAccounts, type SolanaRpc } from './connection';

export interface TreasuryKeypair {
	secretKey: Uint8Array;
	address: string;
}

export function parseTreasuryKeypair(secret: string): TreasuryKeypair | null {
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
		const publicKey = nacl.sign.keyPair.fromSeed(bytes.subarray(0, 32)).publicKey;
		for (let index = 0; index < publicKey.length; index += 1) {
			if (publicKey[index] !== bytes[32 + index]) return null;
		}
		return { secretKey: bytes, address: bs58.encode(publicKey) };
	} catch {
		return null;
	}
}

export function resolveTreasuryAddress(config: ServerConfig): string | null {
	if (config.treasuryAddress) {
		return isAddress(config.treasuryAddress) ? config.treasuryAddress : null;
	}
	const keypair = parseTreasuryKeypair(config.treasuryPrivateKey);
	return keypair ? keypair.address : null;
}

export function treasuryKeyMatchesAddress(config: ServerConfig): boolean | null {
	const keypair = parseTreasuryKeypair(config.treasuryPrivateKey);
	const treasury = resolveTreasuryAddress(config);
	if (!keypair || !treasury) return null;
	return keypair.address === treasury;
}

export interface WithdrawalBroadcast {
	signature: string;
	confirmed: boolean;
	failed: boolean;
}

const CONFIRMATION_TIMEOUT_MS = 30_000;
const CONFIRMATION_POLL_MS = 1_000;

type ConfirmationOutcome = 'confirmed' | 'failed' | 'expired' | 'timeout';

async function waitForConfirmation(
	rpc: SolanaRpc,
	signature: Signature,
	lastValidBlockHeight: bigint
): Promise<ConfirmationOutcome> {
	const deadline = Date.now() + CONFIRMATION_TIMEOUT_MS;
	while (Date.now() < deadline) {
		try {
			const { value } = await rpc.getSignatureStatuses([signature]).send();
			const status = value[0];
			if (status?.err) return 'failed';
			if (
				status?.confirmationStatus === 'confirmed' ||
				status?.confirmationStatus === 'finalized'
			) {
				return 'confirmed';
			}
			const blockHeight = await rpc.getBlockHeight({ commitment: 'confirmed' }).send();
			if (blockHeight > lastValidBlockHeight) return 'expired';
		} catch (error) {
			console.warn('withdrawal confirmation poll failed', signature, error);
		}
		await new Promise((resolve) => setTimeout(resolve, CONFIRMATION_POLL_MS));
	}
	return 'timeout';
}

/**
 * Sends RINU (Token-2022) from the treasury to `destination`'s associated token
 * account, creating that account if needed. The treasury wallet pays the fee.
 */
export async function sendTokensFromTreasury(
	config: ServerConfig,
	destination: string,
	amount: number
): Promise<WithdrawalBroadcast> {
	const treasuryKey = parseTreasuryKeypair(config.treasuryPrivateKey);
	if (!treasuryKey) {
		throw new ApiError(503, 'Treasury signing key is not configured');
	}
	const configuredTreasury = resolveTreasuryAddress(config);
	if (configuredTreasury && configuredTreasury !== treasuryKey.address) {
		throw new ApiError(503, 'Treasury signing key does not match the deposit address');
	}
	if (!isAddress(destination)) {
		throw new ApiError(400, 'Invalid destination wallet');
	}
	if (!config.rinuMint) {
		throw new ApiError(503, 'The RINU mint is not configured');
	}
	if (!Number.isSafeInteger(amount) || amount <= 0) {
		throw new ApiError(400, 'Invalid withdrawal amount');
	}

	const mint = address(config.rinuMint);
	const accounts = await listTokenAccounts(config, treasuryKey.address, config.rinuMint);
	const source = accounts
		.filter((account) => account.amount >= amount)
		.sort((a, b) => b.amount - a.amount)[0];
	if (!source) {
		throw new ApiError(503, 'The treasury does not hold enough RINU for that withdrawal');
	}

	const destinationOwner = address(destination);
	const destinationTokenAccount = await findAssociatedTokenAddress(destinationOwner, mint);

	const signer = await createKeyPairSignerFromBytes(treasuryKey.secretKey);
	const rpc = getRpc(config);
	const { value: latestBlockhash } = await rpc
		.getLatestBlockhash({ commitment: 'confirmed' })
		.send();

	const message = pipe(
		createTransactionMessage({ version: 'legacy' }),
		(tx) => setTransactionMessageFeePayerSigner(signer, tx),
		(tx) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
		(tx) =>
			appendTransactionMessageInstructions(
				[
					getCreateAssociatedTokenIdempotentInstruction({
						payer: signer.address,
						owner: destinationOwner,
						mint,
						associatedToken: destinationTokenAccount
					}),
					getTransferCheckedInstruction({
						source: address(source.address),
						mint,
						destination: destinationTokenAccount,
						authority: signer.address,
						amount: BigInt(amount),
						decimals: source.decimals
					})
				],
				tx
			)
	);
	const signedTransaction = await signTransactionMessageWithSigners(message);
	const signature = getSignatureFromTransaction(signedTransaction);

	try {
		await rpc
			.sendTransaction(getBase64EncodedWireTransaction(signedTransaction), {
				encoding: 'base64',
				skipPreflight: false,
				maxRetries: 3n
			})
			.send();
	} catch (error) {
		console.error('withdrawal broadcast failed', error);
		throw new ApiError(502, 'The withdrawal could not be broadcast');
	}

	invalidateTreasuryBalance(treasuryKey.address);

	const outcome = await waitForConfirmation(rpc, signature, latestBlockhash.lastValidBlockHeight);
	if (outcome === 'expired' || outcome === 'timeout') {
		// The transaction was broadcast. We deliberately do not auto-refund here:
		// a confirmation timeout can still land on-chain, and refunding would let
		// the user withdraw twice.
		console.warn('withdrawal confirmation pending', signature, outcome);
	}

	return { signature, confirmed: outcome === 'confirmed', failed: outcome === 'failed' };
}
