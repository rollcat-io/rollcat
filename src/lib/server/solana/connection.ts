import { Connection } from '@solana/web3.js';

import type { ServerConfig } from '../config';

const balanceCache = new Map<string, { value: number | null; expires: number }>();
const BALANCE_TTL_MS = 15_000;

export function getConnection(config: ServerConfig): Connection {
	return new Connection(config.rpcUrl, 'confirmed');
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
		const response = await fetch(config.rpcUrl, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				jsonrpc: '2.0',
				id: 1,
				method: 'getBalance',
				params: [address, { commitment: 'confirmed' }]
			}),
			signal: AbortSignal.timeout(5000)
		});
		if (!response.ok) throw new Error(`RPC returned ${response.status}`);
		const payload = (await response.json()) as {
			result?: { value?: number };
			error?: { message?: string };
		};
		if (payload.error) throw new Error(payload.error.message ?? 'RPC error');
		if (typeof payload.result?.value !== 'number') throw new Error('RPC returned no balance');
		value = payload.result.value;
	} catch (error) {
		console.warn('solana balance lookup failed', error);
		value = null;
	}
	balanceCache.set(address, { value, expires: Date.now() + BALANCE_TTL_MS });
	return value;
}
