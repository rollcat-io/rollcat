import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';
import type { ParsedTransactionWithMeta } from '@solana/web3.js';
import { describe, expect, it } from 'vitest';

import { parseTreasuryKeypair, sumTreasuryTransfers } from './solana';

function transfer(source: string, destination: string, lamports: number) {
	return {
		program: 'system',
		parsed: { type: 'transfer', info: { source, destination, lamports } },
		programId: { toBase58: () => '11111111111111111111111111111111' },
		stackHeight: null
	};
}

function parsedTransaction(instructions: unknown[]): ParsedTransactionWithMeta {
	return {
		transaction: { message: { instructions } }
	} as unknown as ParsedTransactionWithMeta;
}

describe('deposit transfer extraction', () => {
	const sender = Keypair.generate().publicKey.toBase58();
	const other = Keypair.generate().publicKey.toBase58();
	const treasury = Keypair.generate().publicKey.toBase58();

	it('sums only transfers from the session wallet to the treasury', () => {
		const tx = parsedTransaction([
			transfer(sender, treasury, 100_000_000),
			transfer(sender, other, 9_000_000),
			transfer(other, treasury, 9_000_000),
			transfer(sender, treasury, 50_000_000),
			{ program: 'spl-token', parsed: { type: 'transfer', info: {} } }
		]);
		expect(sumTreasuryTransfers(tx, sender, treasury)).toBe(150_000_000);
	});

	it('returns zero for an unrelated transaction', () => {
		expect(sumTreasuryTransfers(parsedTransaction([]), sender, treasury)).toBe(0);
		expect(
			sumTreasuryTransfers(parsedTransaction([transfer(other, other, 100)]), sender, treasury)
		).toBe(0);
	});
});

describe('treasury key parsing', () => {
	it('accepts base58 and JSON byte arrays', () => {
		const keypair = Keypair.generate();
		const fromBase58 = parseTreasuryKeypair(bs58.encode(keypair.secretKey));
		const fromJson = parseTreasuryKeypair(JSON.stringify([...keypair.secretKey]));
		expect(fromBase58?.publicKey.toBase58()).toBe(keypair.publicKey.toBase58());
		expect(fromJson?.publicKey.toBase58()).toBe(keypair.publicKey.toBase58());
	});

	it('rejects malformed keys', () => {
		expect(parseTreasuryKeypair('')).toBeNull();
		expect(parseTreasuryKeypair('not-a-key')).toBeNull();
		expect(parseTreasuryKeypair('[1,2,3]')).toBeNull();
	});
});
