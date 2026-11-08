import type { PublicConfig } from '#lib/game/types';
import { formatTokenAmount } from '#lib/game/economics';

export function explorerUrl(network: PublicConfig['network'], signature: string): string {
	if (network === 'testnet') return `https://solscan.io/tx/${signature}?cluster=testnet`;
	if (network === 'localnet') {
		return `https://explorer.solana.com/tx/${signature}?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899`;
	}
	return `https://solscan.io/tx/${signature}`;
}

export interface WithdrawalResult {
	signature: string;
	balanceUnits?: number;
	confirmed?: boolean;
	amount?: number;
}

export async function submitWithdrawal(
	amount: number,
	destination: string,
	decimals: number
): Promise<WithdrawalResult> {
	const response = await fetch('/api/withdraw', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			amount: formatTokenAmount(amount, decimals, decimals),
			destination: destination.trim()
		})
	});
	const data = (await response.json()) as WithdrawalResult & { error?: string };
	if (!response.ok || !data.signature) {
		throw new Error(data.error ?? 'Withdrawal failed');
	}
	return data;
}
