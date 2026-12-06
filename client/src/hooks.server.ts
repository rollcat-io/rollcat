import { dev } from '$app/env';
import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
	if (!dev) {
		response.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
	}
	if (response.headers.get('content-type')?.startsWith('text/html')) {
		// SSR pages carry the signed-in player's balances/pending game.
		response.headers.set('cache-control', 'private, no-store');
	}
	return response;
};
