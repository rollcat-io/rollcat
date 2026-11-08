import { createSolanaRpc, isAddress } from '@solana/kit';

import type { ServerConfig } from '../config';

export type SolanaRpc = ReturnType<typeof createSolanaRpc>;

export interface TokenAccountInfo {
	address: string;
	mint: string;
	owner: string;
	amount: number;
	decimals: number;
}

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
	if (address) {
		for (const key of balanceCache.keys()) {
			if (key.startsWith(`${address}:`)) balanceCache.delete(key);
		}
	} else {
		balanceCache.clear();
	}
}

interface ParsedTokenAccountData {
	parsed?: {
		type?: string;
		info?: {
			mint?: string;
			owner?: string;
			tokenAmount?: { amount?: string | number; decimals?: number };
		};
	};
}

function toTokenAccountInfo(addressValue: string, data: unknown): TokenAccountInfo | null {
	const parsed = (data as ParsedTokenAccountData | null)?.parsed;
	const info = parsed?.info;
	if (!info || typeof info.mint !== 'string' || typeof info.owner !== 'string') return null;
	const amount = Number(info.tokenAmount?.amount ?? 0);
	const decimals = Number(info.tokenAmount?.decimals ?? 0);
	if (!Number.isFinite(amount) || !Number.isFinite(decimals)) return null;
	return { address: addressValue, mint: info.mint, owner: info.owner, amount, decimals };
}

/** Reads a single token account via `jsonParsed` and returns its mint, owner, and balance. */
export async function getTokenAccountInfo(
	config: ServerConfig,
	tokenAccount: string
): Promise<TokenAccountInfo | null> {
	if (!isAddress(tokenAccount)) return null;
	try {
		const response = await getRpc(config)
			.getAccountInfo(tokenAccount, { commitment: 'confirmed', encoding: 'jsonParsed' })
			.send({ abortSignal: AbortSignal.timeout(BALANCE_TIMEOUT_MS) });
		if (!response.value) return null;
		return toTokenAccountInfo(tokenAccount, response.value.data);
	} catch (error) {
		console.warn('token account lookup failed', tokenAccount, error);
		return null;
	}
}

/** Lists every token account an owner holds for a specific mint. */
export async function listTokenAccounts(
	config: ServerConfig,
	owner: string,
	mint: string
): Promise<TokenAccountInfo[]> {
	if (!isAddress(owner) || !isAddress(mint)) return [];
	try {
		const response = await getRpc(config)
			.getTokenAccountsByOwner(owner, { mint }, { commitment: 'confirmed', encoding: 'jsonParsed' })
			.send({ abortSignal: AbortSignal.timeout(BALANCE_TIMEOUT_MS) });
		return response.value
			.map((entry) => toTokenAccountInfo(entry.pubkey, entry.account.data))
			.filter((entry): entry is TokenAccountInfo => entry !== null);
	} catch (error) {
		console.warn('token accounts lookup failed', owner, error);
		return [];
	}
}

/** Sums the treasury's balance across all token accounts for the configured mint. */
export async function getTokenBalance(
	config: ServerConfig,
	owner: string,
	mint: string
): Promise<number | null> {
	if (!config.rinuMint) return null;
	const cacheKey = `${owner}:${mint}`;
	const cached = balanceCache.get(cacheKey);
	if (cached && cached.expires > Date.now()) return cached.value;

	let value: number | null;
	try {
		if (!isAddress(owner) || !isAddress(mint)) throw new Error('bad address');
		const response = await getRpc(config)
			.getTokenAccountsByOwner(owner, { mint }, { commitment: 'confirmed', encoding: 'jsonParsed' })
			.send({ abortSignal: AbortSignal.timeout(BALANCE_TIMEOUT_MS) });
		value = response.value.reduce((total, entry) => {
			const parsed = (entry.account.data as ParsedTokenAccountData).parsed?.info;
			return total + Number(parsed?.tokenAmount?.amount ?? 0);
		}, 0);
		if (!Number.isFinite(value)) value = null;
	} catch (error) {
		console.warn('token balance lookup failed', owner, error);
		value = null;
	}
	balanceCache.set(cacheKey, { value, expires: Date.now() + BALANCE_TTL_MS });
	return value;
}
