import { unitsPerToken } from './economics';
import type { Leaderboard, PublicConfig, RollStats } from './types';

/**
 * Wallet-free defaults. Used when the API is unreachable in demo mode so the
 * game can start from the browser price feed alone.
 */
export const DEMO_CONFIG: PublicConfig = {
	durationSeconds: 5,
	stakeAmount: unitsPerToken(9),
	minWithdrawAmount: unitsPerToken(9),
	withdrawFee: 0,
	withdrawFeeBps: 0,
	referralFeeBps: 0,
	network: 'mainnet',
	treasuryAddress: null,
	publicRpcUrl: 'https://api.mainnet-beta.solana.com',
	decimals: 9,
	playEnabled: false,
	playDisabledReason: null
};

export const EMPTY_LEADERBOARD: Leaderboard = { winners: [], losers: [] };

export const EMPTY_ROLL_STATS: RollStats = { wins: 0, losses: 0, up: 0, down: 0, side: 0 };
