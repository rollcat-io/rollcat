import { unitsPerToken } from './economics';
import type { Leaderboard, PublicConfig } from './types';

/**
 * Wallet-free defaults. Used when the API is unreachable in demo mode so the
 * game can start from the browser price feed alone.
 */
export const DEMO_CONFIG: PublicConfig = {
	durationSeconds: 5,
	stakeAmount: unitsPerToken(6),
	network: 'mainnet',
	treasuryAddress: null,
	publicRpcUrl: 'https://api.mainnet-beta.solana.com',
	tokenMint: null,
	tokenDecimals: 6,
	tokenSymbol: 'RINU',
	playEnabled: false,
	playDisabledReason: null
};

export const EMPTY_LEADERBOARD: Leaderboard = { winners: [], losers: [] };
