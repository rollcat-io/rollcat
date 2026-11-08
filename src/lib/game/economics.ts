import type { Direction, GameStatus } from './types';

export function calcPayoutUnits(stakeUnits: number, won: boolean): number {
	return won ? stakeUnits * 2 : 0;
}

export function calcNetUnits(status: GameStatus, payoutUnits: number, debitUnits: number): number {
	if (status === 'won') return payoutUnits - debitUnits;
	if (status === 'lost') return -debitUnits;
	return 0;
}

/**
 * A flat price is a loss for both sides. That is deliberate: the round needs a
 * strict move in the chosen direction to pay out.
 */
export function resolveOutcome(
	direction: Direction,
	startPrice: number,
	endPrice: number
): Extract<GameStatus, 'won' | 'lost'> {
	if (direction === 'up') return endPrice > startPrice ? 'won' : 'lost';
	return endPrice < startPrice ? 'won' : 'lost';
}

/**
 * A flat line settles as a loss, but it is displayed as its own outcome.
 * Detect it from the price snapshot rather than the status alone.
 */
export function isFlatline(
	status: GameStatus,
	startPrice: number,
	endPrice: number | null
): boolean {
	return status === 'lost' && endPrice !== null && endPrice === startPrice;
}

/** Number of base units in one whole token. */
export function unitsPerToken(decimals: number): number {
	return 10 ** Math.max(0, Math.min(18, Math.trunc(decimals)));
}

export function formatTokenAmount(units: number, decimals: number, maxDecimals = 4): string {
	const places = Math.max(0, Math.min(decimals, maxDecimals));
	const value = units / unitsPerToken(decimals);
	return trimZeros(value.toFixed(places));
}

export function formatSignedTokenAmount(units: number, decimals: number, maxDecimals = 4): string {
	const sign = units > 0 ? '+' : units < 0 ? '−' : '';
	return `${sign}${formatTokenAmount(Math.abs(units), decimals, maxDecimals)}`;
}

export function formatPrice(price: number | null | undefined): string {
	if (price == null || !Number.isFinite(price)) return '—';
	return price.toLocaleString('en-US', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
}

/**
 * Parses a human token amount into raw base units without floating point drift.
 * Rejects more precision than the mint supports.
 */
export function parseTokenAmount(input: string, decimals: number): number | null {
	const places = Math.max(0, Math.min(18, Math.trunc(decimals)));
	const value = input.trim();
	if (!/^\d{1,12}(\.\d*)?$/.test(value)) return null;
	const [whole, fraction = ''] = value.split('.');
	if (fraction.length > places) return null;
	const units = Number(whole) * unitsPerToken(places) + Number(fraction.padEnd(places, '0'));
	return Number.isSafeInteger(units) ? units : null;
}

export function shortWallet(wallet: string, head = 4, tail = 4): string {
	if (!wallet) return '';
	if (wallet.length <= head + tail + 1) return wallet;
	return `${wallet.slice(0, head)}…${wallet.slice(-tail)}`;
}

export function formatUtcTime(seconds: number): string {
	if (!seconds) return '—';
	return `${new Date(seconds * 1000).toISOString().replace('T', ' ').slice(0, 19)} UTC`;
}

function trimZeros(value: string): string {
	if (!value.includes('.')) return value;
	return value.replace(/0+$/, '').replace(/\.$/, '');
}
