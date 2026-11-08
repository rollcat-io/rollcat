import {
	AccountRole,
	address,
	getAddressEncoder,
	getProgramDerivedAddress,
	getStructEncoder,
	getU8Encoder,
	getU64Encoder,
	type Address,
	type Instruction
} from '@solana/kit';

/**
 * Token-2022 is a superset of the original SPL Token program with the same
 * instruction layout for the basic instructions we use here.
 */
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
export const ASSOCIATED_TOKEN_PROGRAM_ID = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
export const SYSTEM_PROGRAM_ID = '11111111111111111111111111111111';

const TRANSFER_CHECKED = 12;
const CREATE_ASSOCIATED_TOKEN_IDEMPOTENT = 1;

const transferCheckedData = getStructEncoder([
	['discriminator', getU8Encoder()],
	['amount', getU64Encoder()],
	['decimals', getU8Encoder()]
]);

const createAtaIdempotentData = getU8Encoder().encode(CREATE_ASSOCIATED_TOKEN_IDEMPOTENT);

/** Derives the associated token account for `owner` and `mint` under Token-2022. */
export async function findAssociatedTokenAddress(owner: Address, mint: Address): Promise<Address> {
	const encoder = getAddressEncoder();
	const [associatedToken] = await getProgramDerivedAddress({
		programAddress: address(ASSOCIATED_TOKEN_PROGRAM_ID),
		seeds: [
			encoder.encode(owner),
			encoder.encode(address(TOKEN_2022_PROGRAM_ID)),
			encoder.encode(mint)
		]
	});
	return associatedToken;
}

/**
 * Creates the associated token account if it does not exist yet. Idempotent, so
 * it is safe to include whenever we are not sure whether the account exists.
 */
export function getCreateAssociatedTokenIdempotentInstruction(params: {
	payer: Address;
	owner: Address;
	mint: Address;
	associatedToken: Address;
}): Instruction {
	return {
		programAddress: address(ASSOCIATED_TOKEN_PROGRAM_ID),
		accounts: [
			{ address: params.payer, role: AccountRole.WRITABLE_SIGNER },
			{ address: params.associatedToken, role: AccountRole.WRITABLE },
			{ address: params.owner, role: AccountRole.READONLY },
			{ address: params.mint, role: AccountRole.READONLY },
			{ address: address(SYSTEM_PROGRAM_ID), role: AccountRole.READONLY },
			{ address: address(TOKEN_2022_PROGRAM_ID), role: AccountRole.READONLY }
		],
		data: createAtaIdempotentData
	};
}

/** Token-2022 `transferChecked`: moves a raw base-unit amount and verifies the mint. */
export function getTransferCheckedInstruction(params: {
	source: Address;
	mint: Address;
	destination: Address;
	authority: Address;
	amount: bigint;
	decimals: number;
}): Instruction {
	return {
		programAddress: address(TOKEN_2022_PROGRAM_ID),
		accounts: [
			{ address: params.source, role: AccountRole.WRITABLE },
			{ address: params.mint, role: AccountRole.READONLY },
			{ address: params.destination, role: AccountRole.WRITABLE },
			{ address: params.authority, role: AccountRole.READONLY_SIGNER }
		],
		data: transferCheckedData.encode({
			discriminator: TRANSFER_CHECKED,
			amount: params.amount,
			decimals: params.decimals
		})
	};
}
