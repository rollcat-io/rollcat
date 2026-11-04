import type { PublicConfig } from '#lib/game/types';
import { formatSol } from '#lib/game/economics';

export function explorerUrl(network: PublicConfig['network'], signature: string): string {
	if (network === 'testnet') return `https://solscan.io/tx/${signature}?cluster=testnet`;
	if (network === 'localnet') {
		return `https://explorer.solana.com/tx/${signature}?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899`;
	}
	return `https://solscan.io/tx/${signature}`;
}

export interface WithdrawalResult {
	signature: string;
	balanceLamports?: number;
	confirmed?: boolean;
	lamports?: number;
}

export async function submitWithdrawal(
	lamports: number,
	destination: string
): Promise<WithdrawalResult> {
	const response = await fetch('/api/withdraw', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			amountSol: formatSol(lamports, 9),
			destination: destination.trim()
		})
	});
	const data = (await response.json()) as WithdrawalResult & { error?: string };
	if (!response.ok || !data.signature) {
		throw new Error(data.error ?? 'Withdrawal failed');
	}
	return data;
}
