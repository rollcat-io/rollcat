export interface GraphqlErrorPayload {
	message: string;
	extensions?: Record<string, unknown> & {
		code?: string;
		gameId?: string;
		reason?: string;
	};
}

interface GraphqlPayload<T> {
	data?: T;
	errors?: GraphqlErrorPayload[];
}

export interface GraphqlOptions {
	endpoint: string;
	token?: string | null;
	fetch?: typeof globalThis.fetch;
	signal?: AbortSignal;
}

export class GqlError extends Error {
	code?: string;
	extensions?: GraphqlErrorPayload['extensions'];

	constructor(message: string, extensions?: GraphqlErrorPayload['extensions']) {
		super(message);
		this.name = 'GqlError';
		this.code = extensions?.code;
		this.extensions = extensions;
	}
}

export async function executeGraphql<T>(
	query: string,
	variables: Record<string, unknown> | undefined,
	options: GraphqlOptions
): Promise<T> {
	const requestFetch = options.fetch ?? fetch;
	const response = await requestFetch(options.endpoint, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			...(options.token ? { authorization: `Bearer ${options.token}` } : {})
		},
		body: JSON.stringify({ query, variables }),
		signal: options.signal
	});

	const text = await response.text();
	let payload: GraphqlPayload<T>;
	try {
		payload = JSON.parse(text) as GraphqlPayload<T>;
	} catch {
		throw new GqlError(`The API returned an unexpected response (${response.status})`);
	}

	if (payload.errors?.length) {
		throw new GqlError(payload.errors[0].message, payload.errors[0].extensions);
	}
	if (!payload.data) {
		throw new GqlError(`The API returned no data (${response.status})`);
	}
	return payload.data;
}

/** Browser-side GraphQL call through the SvelteKit BFF proxy. */
export function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
	return executeGraphql<T>(query, variables, { endpoint: '/api/graphql' });
}
