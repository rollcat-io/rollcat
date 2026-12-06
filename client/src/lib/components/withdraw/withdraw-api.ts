import type { PublicConfig } from '#lib/game/types';
import { WITHDRAW_MUTATION } from '#lib/api/documents';
import type { WithdrawResultDto } from '#lib/api/dto';
import { gql } from '#lib/api/graphql';
import { toUnits } from '#lib/api/mappers';

export function explorerUrl(network: PublicConfig['network'], signature: string): string {
	if (network === 'devnet') return `https://solscan.io/tx/${signature}?cluster=devnet`;
	if (network === 'testnet') return `https://solscan.io/tx/${signature}?cluster=testnet`;
	if (network === 'localnet') {
		return `https://explorer.solana.com/tx/${signature}?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899`;
	}
	return `https://solscan.io/tx/${signature}`;
}

export interface WithdrawalResult {
	signature: string | null;
	balanceUnits?: number;
	solBalanceUnits?: number;
	catBalanceUnits?: number;
	confirmed?: boolean;
	status: 'pending' | 'sent' | 'confirmed' | 'failed';
	amount?: number;
	fee?: number;
	net?: number;
}

export async function submitWithdrawal(
	amount: number,
	destination: string,
	requestId: string
): Promise<WithdrawalResult> {
	try {
		const data = await gql<{ withdraw: WithdrawResultDto }>(WITHDRAW_MUTATION, {
			amount: String(amount),
			destination: destination.trim() || null,
			requestId
		});
		return {
			signature: data.withdraw.signature,
			confirmed: data.withdraw.confirmed,
			status: data.withdraw.status,
			amount: toUnits(data.withdraw.amount),
			fee: toUnits(data.withdraw.fee),
			net: toUnits(data.withdraw.net),
			balanceUnits: toUnits(data.withdraw.balance),
			solBalanceUnits: toUnits(data.withdraw.solBalance),
			catBalanceUnits: toUnits(data.withdraw.catBalance)
		};
	} catch (error) {
		throw new Error(error instanceof Error ? error.message : 'Withdrawal failed', {
			cause: error
		});
	}
}
