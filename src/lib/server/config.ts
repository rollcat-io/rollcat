import { isAddress } from '@solana/kit';

import {
	ADMIN_WALLET,
	AUTH_SECRET,
	GAME_DURATION_SECONDS,
	PUBLIC_RPC_URL,
	RINU_DECIMALS,
	RINU_MINT,
	RPC_URL,
	SOLANA_NETWORK,
	SOLVENCY_BUFFER_AMOUNT,
	STAKE_AMOUNT,
	TREASURY_ADDRESS,
	TREASURY_PRIVATE_KEY
} from '$app/env/private';

import { unitsPerToken } from '#lib/game/economics';
import type { PlayDisabledReason, PublicConfig } from '#lib/game/types';

export type SolanaNetwork = PublicConfig['network'];

export interface ServerConfig {
	network: SolanaNetwork;
	rpcUrl: string;
	publicRpcUrl: string;
	durationSeconds: number;
	stakeAmount: number;
	treasuryAddress: string;
	treasuryPrivateKey: string;
	rinuMint: string;
	rinuDecimals: number;
	rinuDecimalsConfigured: boolean;
	adminWallet: string;
	authSecret: string;
	usingDefaultSecret: boolean;
	solvencyBufferAmount: number;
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
const DEFAULT_TOKEN_DECIMALS = 6;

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
	const rinuDecimalsConfigured = RINU_DECIMALS.trim() !== '';
	const rinuDecimals = intValue(RINU_DECIMALS, DEFAULT_TOKEN_DECIMALS, 0, 18);
	const oneToken = unitsPerToken(rinuDecimals);
	const mint = RINU_MINT.trim();

	return {
		network,
		rpcUrl: RPC_URL || defaults.rpc,
		publicRpcUrl: PUBLIC_RPC_URL || defaults.publicRpc,
		durationSeconds: intValue(GAME_DURATION_SECONDS, 5, 1, 120),
		stakeAmount: intValue(STAKE_AMOUNT, oneToken, 1, 10 ** 15),
		treasuryAddress: TREASURY_ADDRESS,
		treasuryPrivateKey: TREASURY_PRIVATE_KEY,
		rinuMint: isAddress(mint) ? mint : '',
		rinuDecimals,
		rinuDecimalsConfigured,
		adminWallet: ADMIN_WALLET,
		authSecret: authSecret || DEV_SECRET,
		usingDefaultSecret: !authSecret,
		solvencyBufferAmount: intValue(SOLVENCY_BUFFER_AMOUNT, 0, 0, 10 ** 15)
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
		stakeAmount: config.stakeAmount,
		network: config.network,
		treasuryAddress: treasuryAddress || null,
		publicRpcUrl: config.publicRpcUrl,
		tokenMint: config.rinuMint || null,
		tokenDecimals: config.rinuDecimals,
		tokenSymbol: 'RINU',
		playEnabled,
		playDisabledReason: playEnabled ? null : reason
	};
}
