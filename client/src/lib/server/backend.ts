import { GRAPHQL_URL } from '$app/env/private';
import { executeGraphql } from '#lib/api/graphql';

const DEFAULT_ENDPOINT = 'http://127.0.0.1:8080/graphql';

/** Resolved on the server; the browser always goes through /api/graphql. */
export function graphqlEndpoint(): string {
	return (GRAPHQL_URL || DEFAULT_ENDPOINT).trim();
}

/** API origin used for non-GraphQL routes such as avatars. */
export function backendBase(): string {
	return graphqlEndpoint().replace(/\/graphql\/?$/, '');
}

export function serverGql<T>(
	query: string,
	variables: Record<string, unknown> | undefined,
	token: string | null,
	signal?: AbortSignal
): Promise<T> {
	return executeGraphql<T>(query, variables, {
		endpoint: graphqlEndpoint(),
		token,
		signal
	});
}
