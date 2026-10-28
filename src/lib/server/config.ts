import { LAMPORTS_PER_SOL } from '#lib/game/economics';
import type { PlayDisabledReason, PublicConfig } from '#lib/game/types';
import { getRuntimeEnv } from './env';

export type SolanaNetwork = PublicConfig['network'];

export interface ServerConfig {
	network: SolanaNetwork;
	rpcUrl: string;
	publicRpcUrl: string;
	durationSeconds: number;
	feeBps: number;
	stakeLamports: number;
	treasuryAddress: string;
	treasuryPrivateKey: string;
	adminWallet: string;
	authSecret: string;
	usingDefaultSecret: boolean;
	solvencyBufferLamports: number;
}

const NETWORKS: Record<SolanaNetwork, { rpc: string; publicRpc: string }> = {
	mainnet: {
		rpc: 'https://api.mainnet-beta.solana.com',
		publicRpc: 'https://api.mainnet-beta.solana.com'
	},
	testnet: {
		rpc: 'https://api.testnet.solana.com',
		publicRpc: 'https://api.testnet.solana.com'
	},
	localnet: {
		rpc: 'http://127.0.0.1:8899',
		publicRpc: 'http://127.0.0.1:8899'
	}
};

const DEV_SECRET = 'upupgo-development-secret-do-not-use-in-production';

function envValue(platform: App.Platform | undefined, key: string): string {
	const env = getRuntimeEnv(platform);
	const value = env[key];
	return typeof value === 'string' ? value.trim() : '';
}

function intValue(raw: string, fallback: number, min: number, max: number): number {
	const parsed = Number.parseInt(raw, 10);
	if (!Number.isFinite(parsed)) return fallback;
	return Math.min(max, Math.max(min, parsed));
}

export function normalizeNetwork(raw: string): SolanaNetwork {
	const value = raw.toLowerCase();
	if (value === 'testnet') return 'testnet';
	if (value === 'localnet' || value === 'localhost') return 'localnet';
	return 'mainnet';
}

export function getServerConfig(platform: App.Platform | undefined): ServerConfig {
	const network = normalizeNetwork(envValue(platform, 'SOLANA_NETWORK'));
	const defaults = NETWORKS[network];
	const authSecret = envValue(platform, 'AUTH_SECRET');

	return {
		network,
		rpcUrl: envValue(platform, 'RPC_URL') || defaults.rpc,
		publicRpcUrl: envValue(platform, 'PUBLIC_RPC_URL') || defaults.publicRpc,
		durationSeconds: intValue(envValue(platform, 'GAME_DURATION_SECONDS'), 5, 1, 120),
		feeBps: intValue(envValue(platform, 'FEE_BPS'), 100, 0, 2000),
		stakeLamports: intValue(
			envValue(platform, 'STAKE_LAMPORTS'),
			Math.round(0.1 * LAMPORTS_PER_SOL),
			100_000,
			1_000 * LAMPORTS_PER_SOL
		),
		treasuryAddress: envValue(platform, 'TREASURY_ADDRESS'),
		treasuryPrivateKey: envValue(platform, 'TREASURY_PRIVATE_KEY'),
		adminWallet: envValue(platform, 'ADMIN_WALLET'),
		authSecret: authSecret || DEV_SECRET,
		usingDefaultSecret: !authSecret,
		solvencyBufferLamports: intValue(
			envValue(platform, 'SOLVENCY_BUFFER_LAMPORTS'),
			Math.round(0.05 * LAMPORTS_PER_SOL),
			0,
			1_000 * LAMPORTS_PER_SOL
		)
	};
}

export function toPublicConfig(
	config: ServerConfig,
	playEnabled: boolean,
	reason: PlayDisabledReason,
	treasuryAddress: string | null | undefined = config.treasuryAddress
): PublicConfig {
	return {
		durationSeconds: config.durationSeconds,
		feeBps: config.feeBps,
		stakeLamports: config.stakeLamports,
		network: config.network,
		treasuryAddress: treasuryAddress || null,
		publicRpcUrl: config.publicRpcUrl,
		playEnabled,
		playDisabledReason: playEnabled ? null : reason
	};
}
