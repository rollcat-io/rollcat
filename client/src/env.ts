import { defineEnvVars } from '@sveltejs/kit/env';

function optionalString(value: string | undefined): string {
	return value?.trim() ?? '';
}

export const variables = defineEnvVars({
	GRAPHQL_URL: {
		schema: optionalString,
		description:
			'Absolute URL of the ROLL INU GraphQL API, for example http://127.0.0.1:8080/graphql.'
	}
});
