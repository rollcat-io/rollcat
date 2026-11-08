import { describe, expect, it } from 'vitest';

import {
	calcNetUnits,
	calcPayoutUnits,
	formatSignedTokenAmount,
	formatTokenAmount,
	isFlatline,
	parseTokenAmount,
	resolveOutcome,
	shortWallet
} from './economics';

const STAKE = 100_000_000;
const DECIMALS = 6;

describe('round economics', () => {
	it('pays exactly 2x the stake on a win', () => {
		expect(calcPayoutUnits(STAKE, true)).toBe(STAKE * 2);
		expect(calcPayoutUnits(STAKE, false)).toBe(0);
	});

	it('reports the real balance change on the stake alone', () => {
		expect(calcNetUnits('won', 200_000_000, 100_000_000)).toBe(100_000_000);
		expect(calcNetUnits('lost', 0, 100_000_000)).toBe(-100_000_000);
		expect(calcNetUnits('void', 0, 100_000_000)).toBe(0);
	});
});

describe('resolveOutcome', () => {
	it('wins only on a strict move in the chosen direction', () => {
		expect(resolveOutcome('up', 100, 100.01)).toBe('won');
		expect(resolveOutcome('up', 100, 99.99)).toBe('lost');
		expect(resolveOutcome('down', 100, 99.99)).toBe('won');
		expect(resolveOutcome('down', 100, 100.01)).toBe('lost');
	});

	it('treats a flat price as a loss for both sides', () => {
		expect(resolveOutcome('up', 100, 100)).toBe('lost');
		expect(resolveOutcome('down', 100, 100)).toBe('lost');
	});
});

describe('isFlatline', () => {
	it('flags only losses that ended exactly where they started', () => {
		expect(isFlatline('lost', 100.6, 100.6)).toBe(true);
		expect(isFlatline('lost', 100.6, 100.61)).toBe(false);
		expect(isFlatline('won', 100.6, 100.6)).toBe(false);
		expect(isFlatline('lost', 100.6, null)).toBe(false);
	});
});

describe('token formatting', () => {
	it('trims trailing zeros', () => {
		expect(formatTokenAmount(1_000_000, DECIMALS)).toBe('1');
		expect(formatTokenAmount(99_000, DECIMALS)).toBe('0.099');
		expect(formatTokenAmount(100_000, DECIMALS)).toBe('0.1');
		expect(formatTokenAmount(0, DECIMALS)).toBe('0');
	});

	it('signs deltas with a real minus glyph', () => {
		expect(formatSignedTokenAmount(99_000, DECIMALS)).toBe('+0.099');
		expect(formatSignedTokenAmount(-101_000, DECIMALS)).toBe('−0.101');
		expect(formatSignedTokenAmount(0, DECIMALS)).toBe('0');
	});

	it('parses user token input without floating point drift', () => {
		expect(parseTokenAmount('0.1', DECIMALS)).toBe(100_000);
		expect(parseTokenAmount('1', DECIMALS)).toBe(1_000_000);
		expect(parseTokenAmount('1.000001', DECIMALS)).toBe(1_000_001);
		expect(parseTokenAmount('0.0000001', DECIMALS)).toBeNull();
		expect(parseTokenAmount('-1', DECIMALS)).toBeNull();
		expect(parseTokenAmount('abc', DECIMALS)).toBeNull();
	});

	it('supports nine-decimal mints', () => {
		expect(parseTokenAmount('1.000000001', 9)).toBe(1_000_000_001);
		expect(formatTokenAmount(1_000_000_001, 9, 9)).toBe('1.000000001');
	});
});

describe('shortWallet', () => {
	it('keeps short values intact', () => {
		expect(shortWallet('abc')).toBe('abc');
		expect(shortWallet('12345678901234567890')).toBe('1234…7890');
	});
});
