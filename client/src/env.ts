import { defineEnvVars } from '@sveltejs/kit/env';

function optionalString(value: string | undefined): string {
	return value?.trim() ?? '';
}

function flag(value: string | undefined): boolean {
	const normalized = value?.trim().toLowerCase();
	return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on';
}

export const variables = defineEnvVars({
	GRAPHQL_URL: {
		schema: optionalString,
		description:
			'Absolute URL of the ROLL INU GraphQL API, for example http://127.0.0.1:8080/graphql.'
	},
	DEMO_MODE: {
		schema: flag,
		description:
			'Run the game as a wallet-free demo. Skips login, deposits, and withdrawals, and starts a demo round immediately.'
	}
});
