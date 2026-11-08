import type { RequestHandler } from './$types';

import { TOKEN_COOKIE } from '#lib/server/auth';
import { graphqlEndpoint } from '#lib/server/backend';

/**
 * Same-origin GraphQL proxy. Keeps the API token in an HttpOnly cookie so
 * browser code never handles it, while programmatic clients can call the Rust
 * API directly with `Authorization: Bearer <token>`.
 */
export const POST: RequestHandler = async ({ request, cookies, fetch }) => {
	const body = await request.text();
	const token = cookies.get(TOKEN_COOKIE);

	const headers: Record<string, string> = {
		'content-type': 'application/json',
		accept: 'application/json'
	};
	if (token) headers.authorization = `Bearer ${token}`;

	try {
		const response = await fetch(graphqlEndpoint(), { method: 'POST', headers, body });
		return new Response(await response.text(), {
			status: response.status,
			headers: {
				'content-type': 'application/json',
				'cache-control': 'no-store'
			}
		});
	} catch (error) {
		console.error('GraphQL proxy failed', error);
		return new Response(JSON.stringify({ errors: [{ message: 'The game API is unavailable' }] }), {
			status: 502,
			headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
		});
	}
};
