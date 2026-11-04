import { describe, expect, it } from 'vitest';

import {
	calcDebitLamports,
	calcFeeLamports,
	calcNetLamports,
	calcPayoutLamports,
	formatSignedSol,
	formatSol,
	isFlatline,
	parseSolToLamports,
	resolveOutcome,
	shortWallet
} from './economics';

const STAKE = 100_000_000; // 0.1 SOL

describe('entry fee economics', () => {
	it('charges 1% on top of the stake', () => {
		expect(calcFeeLamports(STAKE, 100)).toBe(1_000_000);
		expect(calcDebitLamports(STAKE, 100)).toBe(101_000_000);
	});

	it('rounds the fee up to a lamport', () => {
		expect(calcFeeLamports(1, 100)).toBe(1);
		expect(calcFeeLamports(100, 1)).toBe(1);
	});

	it('pays exactly 2x the stake on a win', () => {
		expect(calcPayoutLamports(STAKE, true)).toBe(STAKE * 2);
		expect(calcPayoutLamports(STAKE, false)).toBe(0);
	});

	it('reports the real balance change net of the fee', () => {
		expect(calcNetLamports('won', 200_000_000, 101_000_000)).toBe(99_000_000);
		expect(calcNetLamports('lost', 0, 101_000_000)).toBe(-101_000_000);
		expect(calcNetLamports('void', 0, 101_000_000)).toBe(0);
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

describe('SOL formatting', () => {
	it('trims trailing zeros', () => {
		expect(formatSol(1_000_000_000)).toBe('1');
		expect(formatSol(99_000_000)).toBe('0.099');
		expect(formatSol(100_000_000)).toBe('0.1');
		expect(formatSol(0)).toBe('0');
	});

	it('signs deltas with a real minus glyph', () => {
		expect(formatSignedSol(99_000_000)).toBe('+0.099');
		expect(formatSignedSol(-101_000_000)).toBe('−0.101');
		expect(formatSignedSol(0)).toBe('0');
	});

	it('parses user SOL input without floating point drift', () => {
		expect(parseSolToLamports('0.1')).toBe(100_000_000);
		expect(parseSolToLamports('1')).toBe(1_000_000_000);
		expect(parseSolToLamports('1.000000001')).toBe(1_000_000_001);
		expect(parseSolToLamports('0.0000000001')).toBeNull();
		expect(parseSolToLamports('-1')).toBeNull();
		expect(parseSolToLamports('abc')).toBeNull();
	});
});

describe('shortWallet', () => {
	it('keeps short values intact', () => {
		expect(shortWallet('abc')).toBe('abc');
		expect(shortWallet('12345678901234567890')).toBe('1234…7890');
	});
});
