import type { Instruction } from '@solana/kit';
import type { WalletSigner } from '@solana/kit-plugin-wallet';

import { VERIFY_DEPOSIT_MUTATION } from '#lib/api/documents';
import type { DepositResultDto } from '#lib/api/dto';
import { GqlError, gql } from '#lib/api/graphql';
import { mapSessionUser, toUnits } from '#lib/api/mappers';
import type { SessionUser } from '#lib/game/types';
import { formatTokenAmount } from '#lib/game/economics';

export interface DepositCheck {
	amount: number;
	balanceUnits?: number;
	solBalanceUnits?: number;
	catBalanceUnits?: number;
	alreadyCredited?: boolean;
	user: SessionUser;
}

/** Solana Pay URI for a native SOL transfer. */
export function buildDepositUri(recipient: string, amount: number, decimals: number): string {
	const params = new URLSearchParams({
		amount: formatTokenAmount(amount, decimals, decimals),
		label: 'ROLLCAT',
		message: 'Deposit SOL'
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
				solBalanceUnits: toUnits(data.verifyDeposit.solBalance),
				catBalanceUnits: toUnits(data.verifyDeposit.catBalance),
				alreadyCredited: data.verifyDeposit.alreadyCredited,
				user: mapSessionUser(data.verifyDeposit.user)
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

export async function fetchWalletBalance(rpcUrl: string, wallet: string): Promise<number> {
	const kit = await import('@solana/kit');
	const rpc = kit.createSolanaRpc(rpcUrl);
	const { value } = await rpc.getBalance(kit.address(wallet), { commitment: 'confirmed' }).send();
	return Number(value);
}

/** Sends native SOL from the connected wallet to the treasury. */
export async function sendWalletDeposit(
	signer: WalletSigner,
	rpcUrl: string,
	treasury: string,
	decimals: number,
	amount: number
): Promise<string> {
	const [kit, { getTransferSolInstruction }] = await Promise.all([
		import('@solana/kit'),
		import('@solana-program/system')
	]);

	const rpc = kit.createSolanaRpc(rpcUrl);
	const { value: balance } = await rpc
		.getBalance(signer.address, { commitment: 'confirmed' })
		.send();
	if (balance < BigInt(amount)) {
		throw new Error(
			`You do not have enough SOL in this wallet. Sent amount: ${formatTokenAmount(amount, decimals, decimals)} SOL.`
		);
	}

	const instructions: Instruction[] = [
		getTransferSolInstruction({
			source: signer,
			destination: kit.address(treasury),
			amount: BigInt(amount)
		})
	];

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
