import { address, type createSolanaRpc, type Instruction } from '@solana/kit';
import type { WalletSigner } from '@solana/kit-plugin-wallet';

import { VERIFY_DEPOSIT_MUTATION } from '#lib/api/documents';
import type { DepositResultDto } from '#lib/api/dto';
import { GqlError, gql } from '#lib/api/graphql';
import { toUnits } from '#lib/api/mappers';
import { formatTokenAmount } from '#lib/game/economics';
import {
	findAssociatedTokenAddress,
	getCreateAssociatedTokenIdempotentInstruction,
	getTransferCheckedInstruction
} from '#lib/solana/token';

export interface DepositCheck {
	amount: number;
	balanceUnits?: number;
	alreadyCredited?: boolean;
}

/** Solana Pay URI for a Token-2022 transfer. Wallets resolve it to the treasury ATA. */
export function buildDepositUri(
	recipient: string,
	mint: string,
	amount: number,
	decimals: number
): string {
	const params = new URLSearchParams({
		amount: formatTokenAmount(amount, decimals, decimals),
		'spl-token': mint,
		label: 'ROLL INU',
		message: 'Deposit RINU'
	});
	return `solana:${recipient}?${params.toString()}`;
}

export async function createQrDataUrl(uri: string): Promise<string> {
	const qrcode = await import('qrcode');
	return qrcode.default.toDataURL(uri, {
		width: 260,
		margin: 1,
		errorCorrectionLevel: 'M',
		color: { dark: '#05030c', light: '#f2ffff' }
	});
}

export async function verifyDepositSignature(
	signature: string,
	attempts = 1
): Promise<DepositCheck> {
	for (let attempt = 0; attempt < attempts; attempt += 1) {
		try {
			const data = await gql<{ verifyDeposit: DepositResultDto }>(VERIFY_DEPOSIT_MUTATION, {
				signature
			});
			return {
				amount: toUnits(data.verifyDeposit.amount),
				balanceUnits: toUnits(data.verifyDeposit.balance),
				alreadyCredited: data.verifyDeposit.alreadyCredited
			};
		} catch (error) {
			if (error instanceof GqlError && error.code === 'NOT_FOUND' && attempt < attempts - 1) {
				await new Promise((resolve) => setTimeout(resolve, 1600));
				continue;
			}
			throw new Error(error instanceof Error ? error.message : 'Verification failed', {
				cause: error
			});
		}
	}
	throw new Error('Verification failed');
}

interface ParsedTokenAccountEntry {
	pubkey: string;
	account: {
		data: {
			parsed?: {
				info?: {
					mint?: string;
					owner?: string;
					tokenAmount?: { amount?: string | number; decimals?: number };
				};
			};
		};
	};
}

async function listOwnedTokenAccounts(
	rpc: ReturnType<typeof createSolanaRpc>,
	owner: string,
	mint: string
): Promise<{ address: string; amount: number; decimals: number }[]> {
	const response = await rpc
		.getTokenAccountsByOwner(
			address(owner),
			{ mint: address(mint) },
			{ commitment: 'confirmed', encoding: 'jsonParsed' }
		)
		.send();
	return (response.value as unknown as ParsedTokenAccountEntry[])
		.map((entry) => {
			const info = entry.account.data.parsed?.info;
			if (!info) return null;
			return {
				address: entry.pubkey,
				amount: Number(info.tokenAmount?.amount ?? 0),
				decimals: Number(info.tokenAmount?.decimals ?? 0)
			};
		})
		.filter((entry): entry is { address: string; amount: number; decimals: number } => {
			return entry !== null && Number.isFinite(entry.amount);
		});
}

/** Sends RINU from the connected wallet to the treasury using Token-2022. */
export async function sendWalletDeposit(
	signer: WalletSigner,
	rpcUrl: string,
	treasury: string,
	mint: string,
	decimals: number,
	amount: number
): Promise<string> {
	const kit = await import('@solana/kit');

	const rpc = kit.createSolanaRpc(rpcUrl);
	const owner = signer.address as unknown as string;
	const senderAccounts = await listOwnedTokenAccounts(rpc, owner, mint);
	const source = senderAccounts
		.filter((account) => account.amount >= amount)
		.sort((a, b) => b.amount - a.amount)[0];
	if (!source) {
		throw new Error(
			`You do not have enough RINU in this wallet. Sent amount: ${formatTokenAmount(amount, decimals, decimals)} RINU.`
		);
	}

	const treasuryAccounts = await listOwnedTokenAccounts(rpc, treasury, mint);
	const treasuryTokenAccount = treasuryAccounts[0]?.address;
	const mintAddress = kit.address(mint);
	const destination =
		(treasuryTokenAccount ? kit.address(treasuryTokenAccount) : null) ??
		(await findAssociatedTokenAddress(kit.address(treasury), mintAddress));

	const instructions: Instruction[] = [];
	if (!treasuryTokenAccount) {
		instructions.push(
			getCreateAssociatedTokenIdempotentInstruction({
				payer: signer.address,
				owner: kit.address(treasury),
				mint: mintAddress,
				associatedToken: destination
			})
		);
	}
	instructions.push(
		getTransferCheckedInstruction({
			source: kit.address(source.address),
			mint: mintAddress,
			destination,
			authority: signer.address,
			amount: BigInt(amount),
			decimals: source.decimals
		})
	);

	const { value: latestBlockhash } = await rpc
		.getLatestBlockhash({ commitment: 'confirmed' })
		.send();
	const message = kit.pipe(
		kit.createTransactionMessage({ version: 'legacy' }),
		(tx) => kit.setTransactionMessageFeePayerSigner(signer, tx),
		(tx) => kit.setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
		(tx) => kit.appendTransactionMessageInstructions(instructions, tx)
	);

	// Wallets that can hand back a signed transaction go through our own RPC so
	// the deposit always lands on the cluster this app is configured for.
	if (kit.isTransactionModifyingSigner(signer) || kit.isTransactionPartialSigner(signer)) {
		const signedTransaction = await kit.signTransactionMessageWithSigners(message);
		await rpc
			.sendTransaction(kit.getBase64EncodedWireTransaction(signedTransaction), {
				encoding: 'base64',
				skipPreflight: false,
				maxRetries: 3n
			})
			.send();
		return kit.getSignatureFromTransaction(signedTransaction);
	}

	// Sending-only wallets (hardware, some mobile wallets) broadcast themselves.
	const signature = await kit.signAndSendTransactionMessageWithSigners(message);
	return kit.getBase58Decoder().decode(signature);
}
