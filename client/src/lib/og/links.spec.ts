import { describe, expect, it } from 'vitest';

import { formatLamports, gamePath, invitePath, ogImagePath, ogVersion } from './links';

describe('invite links', () => {
	it('keeps the referrer in front of the gift', () => {
		expect(invitePath('tom')).toBe('/r/tom');
		expect(invitePath('tom', 'jim')).toBe('/r/tom/jim');
		expect(invitePath('tom', 'jim')).not.toContain('?gift=');
	});

	it('passes both codes into the game auth flow', () => {
		expect(gamePath('tom', 'jim')).toBe('/?ref=tom&gift=jim');
		expect(gamePath('tom')).toBe('/?ref=tom');
		expect(gamePath()).toBe('/');
	});

	it('builds path-based OG image URLs', () => {
		expect(ogImagePath('normal')).toBe('/og/normal');
		expect(ogImagePath('invite', 'tom')).toBe('/og/invite/tom');
		expect(ogImagePath('gift', 'tom', 'jim')).toBe('/og/gift/tom/jim');
		expect(ogImagePath('gift', 'tom', null)).toBe('/og/invite/tom');
	});

	it('formats lamports without losing precision', () => {
		expect(formatLamports('1000000000')).toBe('1');
		expect(formatLamports('500000000')).toBe('0.5');
		expect(formatLamports('123456789')).toBe('0.123456789');
		expect(formatLamports('0')).toBe('0');
	});

	it('versions OG images by profile data', () => {
		expect(ogVersion('tom', 'a')).toBe(ogVersion('tom', 'a'));
		expect(ogVersion('tom', 'a')).not.toBe(ogVersion('tom', 'b'));
	});
});
