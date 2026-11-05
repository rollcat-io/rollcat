import { createSolanaRpc, isAddress } from '@solana/kit';

import type { ServerConfig } from '../config';

export type SolanaRpc = ReturnType<typeof createSolanaRpc>;

const rpcCache = new Map<string, SolanaRpc>();
const balanceCache = new Map<string, { value: number | null; expires: number }>();
const BALANCE_TTL_MS = 15_000;
const BALANCE_TIMEOUT_MS = 5_000;

export function getRpc(config: ServerConfig): SolanaRpc {
	const cached = rpcCache.get(config.rpcUrl);
	if (cached) return cached;
	const rpc = createSolanaRpc(config.rpcUrl);
	rpcCache.set(config.rpcUrl, rpc);
	return rpc;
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
		if (!isAddress(address)) throw new Error('bad address');
		const response = await getRpc(config)
			.getBalance(address, { commitment: 'confirmed' })
			.send({ abortSignal: AbortSignal.timeout(BALANCE_TIMEOUT_MS) });
		value = Number(response.value);
	} catch (error) {
		console.warn('solana balance lookup failed', error);
		value = null;
	}
	balanceCache.set(address, { value, expires: Date.now() + BALANCE_TTL_MS });
	return value;
}
