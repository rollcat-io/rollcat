import type { PublicConfig } from './types';
import type { ActiveBet } from './bet';

export function betRemainingMs(bet: ActiveBet | null, now: number): number {
	if (!bet) return 0;
	return Math.max(0, bet.endTs * 1000 - now);
}

export function betRoundProgress(
	bet: ActiveBet | null,
	config: PublicConfig | null,
	remainingMs: number
): number {
	if (!bet || !config) return 0;
	const total = config.durationSeconds * 1000;
	return Math.min(1, Math.max(0, 1 - remainingMs / total));
}

export function betIsWinning(bet: ActiveBet | null, price: number | null): boolean {
	if (!bet || price === null) return false;
	return bet.direction === 'up' ? price > bet.entryPrice : price < bet.entryPrice;
}

export function betIsTied(bet: ActiveBet | null, price: number | null): boolean {
	return Boolean(bet && price !== null && price === bet.entryPrice);
}

export function betDeltaPercent(bet: ActiveBet | null, price: number | null): number | null {
	if (!bet || price === null) return null;
	return ((price - bet.entryPrice) / bet.entryPrice) * 100;
}
