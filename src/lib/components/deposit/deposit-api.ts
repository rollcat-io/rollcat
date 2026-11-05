import type { WalletSigner } from '@solana/kit-plugin-wallet';
import { formatSol } from '#lib/game/economics';

export interface DepositCheck {
	lamports: number;
	balanceLamports?: number;
	alreadyCredited?: boolean;
}

export function buildDepositUri(address: string, lamports: number): string {
	return `solana:${address}?amount=${formatSol(lamports, 9)}&label=ROLL%20INU&message=Deposit`;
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
		const response = await fetch('/api/deposit', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ signature })
		});
		const data = (await response.json()) as DepositCheck & { error?: string };
		if (response.ok) return data;
		if (response.status === 404 && attempt < attempts - 1) {
			await new Promise((resolve) => setTimeout(resolve, 1600));
			continue;
		}
		throw new Error(data.error ?? 'Verification failed');
	}
	throw new Error('Verification failed');
}

/** Sends a plain SOL transfer from the connected wallet to the treasury. */
export async function sendWalletDeposit(
	signer: WalletSigner,
	rpcUrl: string,
	destination: string,
	lamports: number
): Promise<string> {
	const kit = await import('@solana/kit');
	const { getTransferSolInstruction } = await import('@solana-program/system');

	const rpc = kit.createSolanaRpc(rpcUrl);
	const { value: latestBlockhash } = await rpc
		.getLatestBlockhash({ commitment: 'confirmed' })
		.send();
	const message = kit.pipe(
		kit.createTransactionMessage({ version: 'legacy' }),
		(tx) => kit.setTransactionMessageFeePayerSigner(signer, tx),
		(tx) => kit.setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
		(tx) =>
			kit.appendTransactionMessageInstruction(
				getTransferSolInstruction({
					source: signer,
					destination: kit.address(destination),
					amount: kit.lamports(BigInt(lamports))
				}),
				tx
			)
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
