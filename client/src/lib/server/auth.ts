import { dev } from '$app/env';
import { COOKIE_SECURE } from '$app/env/private';

export const TOKEN_COOKIE = 'rollcat_token';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

function secureCookies(): boolean {
	const configured = COOKIE_SECURE.trim().toLowerCase();
	if (configured) {
		return (
			configured === '1' || configured === 'true' || configured === 'yes' || configured === 'on'
		);
	}
	// Never rely on url.protocol here: a TLS-terminating proxy may present an
	// http URL to SvelteKit. Production defaults to Secure; local dev does not.
	return !dev;
}

export function sessionCookieOptions() {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: secureCookies(),
		maxAge: SESSION_TTL_SECONDS
	};
}
