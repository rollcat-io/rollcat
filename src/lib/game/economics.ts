import type { Direction, GameStatus } from './types';

export const LAMPORTS_PER_SOL = 1_000_000_000;
export const BPS_DENOMINATOR = 10_000;

/** Fee is charged on top of the stake, rounded up to the lamport. */
export function calcFeeLamports(stakeLamports: number, feeBps: number): number {
	return Math.ceil((stakeLamports * feeBps) / BPS_DENOMINATOR);
}

export function calcDebitLamports(stakeLamports: number, feeBps: number): number {
	return stakeLamports + calcFeeLamports(stakeLamports, feeBps);
}

export function calcPayoutLamports(stakeLamports: number, won: boolean): number {
	return won ? stakeLamports * 2 : 0;
}

export function calcNetLamports(
	status: GameStatus,
	payoutLamports: number,
	debitLamports: number
): number {
	if (status === 'won') return payoutLamports - debitLamports;
	if (status === 'lost') return -debitLamports;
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

export function formatSol(lamports: number, maxDecimals = 4): string {
	const value = lamports / LAMPORTS_PER_SOL;
	return trimZeros(value.toFixed(maxDecimals));
}

export function formatSignedSol(lamports: number, maxDecimals = 4): string {
	const sign = lamports > 0 ? '+' : lamports < 0 ? '−' : '';
	return `${sign}${formatSol(Math.abs(lamports), maxDecimals)}`;
}

export function formatPrice(price: number | null | undefined): string {
	if (price == null || !Number.isFinite(price)) return '—';
	return price.toLocaleString('en-US', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
}

export function parseSolToLamports(input: string): number | null {
	const value = input.trim();
	if (!/^\d{1,7}(\.\d{0,9})?$/.test(value)) return null;
	const [whole, fraction = ''] = value.split('.');
	const lamports = Number(whole) * LAMPORTS_PER_SOL + Number(fraction.padEnd(9, '0').slice(0, 9));
	return Number.isSafeInteger(lamports) ? lamports : null;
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
