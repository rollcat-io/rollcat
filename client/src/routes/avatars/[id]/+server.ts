import type { RequestHandler } from './$types';

import { backendBase } from '#lib/server/backend';

const AVATAR_ID = /^[0-9a-f]{64}$/;

/** Same-origin proxy for content-addressed API avatars. */
export const GET: RequestHandler = async ({ params, fetch }) => {
	if (!AVATAR_ID.test(params.id)) {
		return new Response(null, { status: 404 });
	}

	try {
		const response = await fetch(`${backendBase()}/avatars/${params.id}`);
		if (!response.ok) {
			return new Response(null, { status: response.status });
		}
		return new Response(response.body, {
			status: 200,
			headers: {
				'content-type': response.headers.get('content-type') ?? 'image/jpeg',
				'cache-control': 'public, max-age=31536000, immutable'
			}
		});
	} catch (error) {
		console.error('Avatar proxy failed', error);
		return new Response(null, { status: 502 });
	}
};
