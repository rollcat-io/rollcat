import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { describe, expect, it } from 'vitest';

import {
	extractTokenTransfers,
	parseTreasuryKeypair,
	sumTreasuryTokenDelta,
	type ParsedTransactionLike
} from './solana';

function randomAddress(): string {
	return bs58.encode(nacl.sign.keyPair().publicKey);
}

function transfer(
	source: string,
	destination: string,
	amount: number,
	mint?: string,
	type: 'transfer' | 'transferChecked' = 'transferChecked'
) {
	if (type === 'transferChecked') {
		return {
			program: 'spl-token-2022',
			programId: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
			parsed: {
				type,
				info: { source, destination, mint, authority: source, tokenAmount: { amount, decimals: 6 } }
			}
		};
	}
	return {
		program: 'spl-token-2022',
		programId: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
		parsed: { type, info: { source, destination, authority: source, amount } }
	};
}

function parsedTransaction(
	instructions: unknown[],
	meta?: ParsedTransactionLike['meta']
): ParsedTransactionLike {
	return {
		transaction: { message: { accountKeys: [], instructions } },
		meta: meta ?? null
	} as ParsedTransactionLike;
}

describe('deposit transfer extraction', () => {
	const senderTokenAccount = randomAddress();
	const treasuryTokenAccount = randomAddress();
	const other = randomAddress();
	const mint = randomAddress();

	it('extracts token transfers for the configured mint', () => {
		const tx = parsedTransaction([
			transfer(senderTokenAccount, treasuryTokenAccount, 100_000_000, mint),
			transfer(senderTokenAccount, other, 9_000_000, mint),
			transfer(senderTokenAccount, treasuryTokenAccount, 50_000_000, randomAddress()),
			transfer(senderTokenAccount, treasuryTokenAccount, 25_000_000, mint, 'transfer'),
			{ program: 'system', parsed: { type: 'transfer', info: {} } }
		]);
		const transfers = extractTokenTransfers(tx, mint);
		// The untyped `transfer` has no mint field; its mint is resolved from the
		// token account later, so extraction keeps it as a candidate.
		expect(transfers).toHaveLength(3);
		expect(transfers.reduce((total, item) => total + item.amount, 0)).toBe(134_000_000);
	});

	it('returns nothing for unrelated transactions', () => {
		expect(extractTokenTransfers(parsedTransaction([]), mint)).toHaveLength(0);
		expect(
			extractTokenTransfers(
				parsedTransaction([transfer(senderTokenAccount, treasuryTokenAccount, 0, mint)]),
				mint
			)
		).toHaveLength(0);
	});
});

describe('treasury token delta', () => {
	const treasury = randomAddress();
	const mint = randomAddress();

	it('sums only increases of treasury-owned accounts for the mint', () => {
		const tx = parsedTransaction([], {
			preTokenBalances: [
				{ accountIndex: 2, mint, owner: treasury, uiTokenAmount: { amount: '100' } },
				{ accountIndex: 3, mint, owner: treasury, uiTokenAmount: { amount: '500' } },
				{ accountIndex: 4, mint, owner: randomAddress(), uiTokenAmount: { amount: '0' } }
			],
			postTokenBalances: [
				{ accountIndex: 2, mint, owner: treasury, uiTokenAmount: { amount: '400' } },
				{ accountIndex: 3, mint, owner: treasury, uiTokenAmount: { amount: '500' } },
				{ accountIndex: 4, mint, owner: randomAddress(), uiTokenAmount: { amount: '900' } }
			]
		});
		expect(sumTreasuryTokenDelta(tx, treasury, mint)).toBe(300);
	});

	it('ignores a different mint', () => {
		const tx = parsedTransaction([], {
			preTokenBalances: [
				{ accountIndex: 2, mint, owner: treasury, uiTokenAmount: { amount: '0' } }
			],
			postTokenBalances: [
				{ accountIndex: 2, mint, owner: treasury, uiTokenAmount: { amount: '400' } }
			]
		});
		expect(sumTreasuryTokenDelta(tx, treasury, randomAddress())).toBe(0);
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
