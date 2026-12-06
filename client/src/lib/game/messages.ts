import type { PublicConfig } from './types';

/** Explains why live play is unavailable, in player-facing language. */
export function liveDisabledText(config: PublicConfig): string {
	switch (config.playDisabledReason) {
		case 'paused':
			return 'Live play is paused';
		case 'treasury_unconfigured':
			return 'Live play is not configured';
		case 'treasury_key_missing':
			return 'Live payouts are disabled — treasury signing key missing';
		case 'treasury_key_mismatch':
			return 'Live payouts are disabled — treasury key does not match the deposit address';
		case 'treasury_low':
			return 'Live payouts are paused — house balance is low';
		case 'rpc_unavailable':
			return 'Solana is unreachable — live play paused';
		default:
			return 'Live play is unavailable';
	}
}
