export const TOKEN_COOKIE = 'roll_inu_token';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export function sessionCookieOptions(secure: boolean) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure,
		maxAge: SESSION_TTL_SECONDS
	};
}
