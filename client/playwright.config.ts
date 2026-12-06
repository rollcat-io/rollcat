import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		port: 3000,
		env: {
			GRAPHQL_URL: 'http://127.0.0.1:8080/graphql',
			GRAPHQL_WS_URL: 'ws://127.0.0.1:8080/graphql/ws',
			DEMO_MODE: 'true',
			CUTSCENE_CHANCE: '30',
			CUTSCENE_ICU_ENABLED: 'true',
			CUTSCENE_WINNING_SON_ENABLED: 'true',
			CUTSCENE_GHOST_TV_ENABLED: 'true',
			CUTSCENE_OOGA_BOOGA_ENABLED: 'true',
			CUTSCENE_OURLANA_ENABLED: 'true',
			CUTSCENE_DUBAI_ENABLED: 'true',
			CUTSCENE_STOP_IT_BRO_ENABLED: 'true'
		}
	},
	testMatch: '**/*.e2e.{ts,js}'
});
