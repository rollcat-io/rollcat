import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		port: 3000,
		env: { GRAPHQL_URL: 'http://127.0.0.1:8080/graphql', ICU_LOSSES_REQUIRED: '3' }
	},
	testMatch: '**/*.e2e.{ts,js}'
});
