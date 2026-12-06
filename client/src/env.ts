import { defineEnvVars } from '@sveltejs/kit/env';

function optionalString(value: string | undefined): string {
	return value?.trim() ?? '';
}

function flag(value: string | undefined): boolean {
	const normalized = value?.trim().toLowerCase();
	return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on';
}

function enabledFlag(value: string | undefined): boolean {
	if (value === undefined || value.trim() === '') return true;
	return flag(value);
}

function overlaySeconds(value: string | undefined): number {
	const raw = value?.trim();
	if (!raw) return 8;
	const parsed = Number(raw);
	if (!Number.isFinite(parsed)) return 8;
	return Math.min(120, Math.max(0, Math.round(parsed)));
}

function cutsceneChance(value: string | undefined): number {
	const raw = value?.trim();
	if (!raw) return 30;
	const parsed = Number(raw);
	if (!Number.isFinite(parsed)) return 30;
	return Math.min(100, Math.max(0, Math.round(parsed)));
}

export const variables = defineEnvVars({
	GRAPHQL_URL: {
		schema: optionalString,
		description:
			'Absolute URL of the ROLLCAT GraphQL API, for example http://127.0.0.1:8080/graphql.'
	},
	GRAPHQL_WS_URL: {
		public: true,
		schema: optionalString,
		description:
			'Absolute ws:// or wss:// URL of the ROLLCAT GraphQL subscription endpoint, for example ws://127.0.0.1:8080/graphql/ws. Defaults to the same origin at /graphql/ws.'
	},
	DEMO_MODE: {
		schema: flag,
		description:
			'Run the game as a wallet-free demo. Skips login, deposits, and withdrawals, and starts a demo round immediately.'
	},
	COOKIE_SECURE: {
		schema: optionalString,
		description:
			'Force the session cookie Secure flag. Empty means auto: required outside dev, optional in dev.'
	},
	LAST_GAME_OVERLAY_SECONDS: {
		public: true,
		schema: overlaySeconds,
		description:
			'Seconds a newly settled game stays in the breaking-news overlay. Zero disables the overlay.'
	},
	CUTSCENE_CHANCE: {
		public: true,
		schema: cutsceneChance,
		description:
			'Percent chance that a losing roll opens a cutscene or the roaming-cat easter egg. Zero disables both.'
	},
	CUTSCENE_ICU_ENABLED: {
		public: true,
		schema: enabledFlag,
		description: 'Include the ICU cutscene in the rotation. Enabled by default.'
	},
	CUTSCENE_WINNING_SON_ENABLED: {
		public: true,
		schema: enabledFlag,
		description: 'Include the winning-son cutscene in the rotation. Enabled by default.'
	},
	CUTSCENE_GHOST_TV_ENABLED: {
		public: true,
		schema: enabledFlag,
		description: 'Include the ghost-TV cutscene in the rotation. Enabled by default.'
	},
	CUTSCENE_OOGA_BOOGA_ENABLED: {
		public: true,
		schema: enabledFlag,
		description: 'Include the ooga-booga caveman cutscene in the rotation. Enabled by default.'
	},
	CUTSCENE_OURLANA_ENABLED: {
		public: true,
		schema: enabledFlag,
		description: 'Include the ourlana propaganda cutscene in the rotation. Enabled by default.'
	},
	CUTSCENE_DUBAI_ENABLED: {
		public: true,
		schema: enabledFlag,
		description: 'Include the Burj Khalifa dubai-pump cutscene in the rotation. Enabled by default.'
	},
	CUTSCENE_STOP_IT_BRO_ENABLED: {
		public: true,
		schema: enabledFlag,
		description:
			'Include the roaming-cat stop-it-bro easter egg in the loss rotation. Enabled by default.'
	}
});
