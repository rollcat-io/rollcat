import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { describe, expect, it } from 'vitest';

import { parseTreasuryKeypair, sumTreasuryTransfers, type ParsedTransactionLike } from './solana';

function randomAddress(): string {
	return bs58.encode(nacl.sign.keyPair().publicKey);
}

function transfer(source: string, destination: string, lamports: number) {
	return {
		program: 'system',
		programId: '11111111111111111111111111111111',
		parsed: { type: 'transfer', info: { source, destination, lamports } }
	};
}

function parsedTransaction(instructions: unknown[]): ParsedTransactionLike {
	return {
		transaction: { message: { accountKeys: [], instructions } }
	} as ParsedTransactionLike;
}

describe('deposit transfer extraction', () => {
	const sender = randomAddress();
	const other = randomAddress();
	const treasury = randomAddress();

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
		const keyPair = nacl.sign.keyPair();
		const expected = bs58.encode(keyPair.publicKey);
		const fromBase58 = parseTreasuryKeypair(bs58.encode(keyPair.secretKey));
		const fromJson = parseTreasuryKeypair(JSON.stringify([...keyPair.secretKey]));
		expect(fromBase58?.address).toBe(expected);
		expect(fromJson?.address).toBe(expected);
	});

	it('rejects malformed keys', () => {
		expect(parseTreasuryKeypair('')).toBeNull();
		expect(parseTreasuryKeypair('not-a-key')).toBeNull();
		expect(parseTreasuryKeypair('[1,2,3]')).toBeNull();
	});

	it('rejects a secret key whose public half does not match', () => {
		const keyPair = nacl.sign.keyPair();
		const other = nacl.sign.keyPair();
		const tampered = Uint8Array.from(keyPair.secretKey);
		tampered.set(other.publicKey, 32);
		expect(parseTreasuryKeypair(bs58.encode(tampered))).toBeNull();
	});
});
