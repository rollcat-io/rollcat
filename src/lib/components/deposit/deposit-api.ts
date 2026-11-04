import type { BaseMessageSignerWalletAdapter } from '@solana/wallet-adapter-base';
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
	adapter: BaseMessageSignerWalletAdapter,
	rpcUrl: string,
	address: string,
	lamports: number
): Promise<string> {
	if (!adapter.publicKey) throw new Error('Wallet public key is unavailable');
	const { Connection, PublicKey, SystemProgram, Transaction } = await import('@solana/web3.js');
	const connection = new Connection(rpcUrl, 'confirmed');
	const transaction = new Transaction().add(
		SystemProgram.transfer({
			fromPubkey: adapter.publicKey,
			toPubkey: new PublicKey(address),
			lamports
		})
	);
	transaction.feePayer = adapter.publicKey;
	return adapter.sendTransaction(transaction, connection);
}
