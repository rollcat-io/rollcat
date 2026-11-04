import {
	ADMIN_WALLET,
	AUTH_SECRET,
	FEE_BPS,
	GAME_DURATION_SECONDS,
	PUBLIC_RPC_URL,
	RPC_URL,
	SOLANA_NETWORK,
	SOLVENCY_BUFFER_LAMPORTS,
	STAKE_LAMPORTS,
	TREASURY_ADDRESS,
	TREASURY_PRIVATE_KEY
} from '$app/env/private';

import { LAMPORTS_PER_SOL } from '#lib/game/economics';
import type { PlayDisabledReason, PublicConfig } from '#lib/game/types';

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

const DEV_SECRET = 'roll-inu-development-secret-do-not-use-in-production';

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

export function getServerConfig(): ServerConfig {
	const network = normalizeNetwork(SOLANA_NETWORK);
	const defaults = NETWORKS[network];
	const authSecret = AUTH_SECRET;

	return {
		network,
		rpcUrl: RPC_URL || defaults.rpc,
		publicRpcUrl: PUBLIC_RPC_URL || defaults.publicRpc,
		durationSeconds: intValue(GAME_DURATION_SECONDS, 5, 1, 120),
		feeBps: intValue(FEE_BPS, 100, 0, 2000),
		stakeLamports: intValue(
			STAKE_LAMPORTS,
			Math.round(0.1 * LAMPORTS_PER_SOL),
			100_000,
			1_000 * LAMPORTS_PER_SOL
		),
		treasuryAddress: TREASURY_ADDRESS,
		treasuryPrivateKey: TREASURY_PRIVATE_KEY,
		adminWallet: ADMIN_WALLET,
		authSecret: authSecret || DEV_SECRET,
		usingDefaultSecret: !authSecret,
		solvencyBufferLamports: intValue(
			SOLVENCY_BUFFER_LAMPORTS,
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
