import { defineEnvVars } from '@sveltejs/kit/env';

/** Optional string variable. Missing values become an empty string. */
function optionalString(value: string | undefined): string {
	return value?.trim() ?? '';
}

export const variables = defineEnvVars({
	SOLANA_NETWORK: {
		schema: optionalString,
		description: 'mainnet, testnet, or localnet'
	},
	RPC_URL: {
		schema: optionalString,
		description: 'Server-side Solana RPC endpoint. Can contain an API key.'
	},
	PUBLIC_RPC_URL: {
		schema: optionalString,
		description: 'Solana RPC endpoint exposed to the browser.'
	},
	GAME_DURATION_SECONDS: {
		schema: optionalString,
		description: 'Round length in seconds, clamped 1-120.'
	},
	STAKE_AMOUNT: {
		schema: optionalString,
		description: 'Fixed stake per round in RINU base units.'
	},
	RINU_MINT: {
		schema: optionalString,
		description: 'Token-2022 mint address of the $RINU token used for deposits and withdrawals.'
	},
	RINU_DECIMALS: {
		schema: optionalString,
		description: 'Decimals of the $RINU mint. Defaults to 6.'
	},
	TREASURY_ADDRESS: {
		schema: optionalString,
		description: 'Deposit address; derived from the key if omitted.'
	},
	TREASURY_PRIVATE_KEY: {
		schema: optionalString,
		description: 'Base58 secret key or JSON byte array. Required for withdrawals.'
	},
	ADMIN_WALLET: {
		schema: optionalString,
		description: 'Wallet address allowed into /admin.'
	},
	AUTH_SECRET: {
		schema: optionalString,
		description: 'HMAC secret for session cookies. Set in production.'
	},
	SOLVENCY_BUFFER_AMOUNT: {
		schema: optionalString,
		description: 'Extra house buffer above liabilities, in RINU base units.'
	},
	DATABASE_PATH: {
		schema: optionalString,
		description: 'SQLite database file. Defaults to data/upupgo.db.'
	}
});
