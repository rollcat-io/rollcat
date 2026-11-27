import { defineEnvVars } from '@sveltejs/kit/env';

function optionalString(value: string | undefined): string {
	return value?.trim() ?? '';
}

function flag(value: string | undefined): boolean {
	const normalized = value?.trim().toLowerCase();
	return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on';
}

function overlaySeconds(value: string | undefined): number {
	const raw = value?.trim();
	if (!raw) return 8;
	const parsed = Number(raw);
	if (!Number.isFinite(parsed)) return 8;
	return Math.min(120, Math.max(0, Math.round(parsed)));
}

function icuLosses(value: string | undefined): number {
	const raw = value?.trim();
	if (!raw) return 3;
	const parsed = Number(raw);
	if (!Number.isInteger(parsed)) return 3;
	return Math.min(100, Math.max(0, parsed));
}

export const variables = defineEnvVars({
	GRAPHQL_URL: {
		schema: optionalString,
		description:
			'Absolute URL of the ROLLCAT GraphQL API, for example http://127.0.0.1:8080/graphql.'
	},
	DEMO_MODE: {
		schema: flag,
		description:
			'Run the game as a wallet-free demo. Skips login, deposits, and withdrawals, and starts a demo round immediately.'
	},
	LAST_GAME_OVERLAY_SECONDS: {
		public: true,
		schema: overlaySeconds,
		description:
			'Seconds a newly settled game stays in the breaking-news overlay. Zero disables the overlay.'
	},
	ICU_LOSSES_REQUIRED: {
		public: true,
		schema: icuLosses,
		description:
			'Consecutive losses required to trigger the ICU zoom-out. Zero disables the cutscene.'
	}
});
