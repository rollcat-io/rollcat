import { json } from '@sveltejs/kit';

import { GqlError } from '#lib/api/graphql';

export async function readJson<T>(request: Request): Promise<T | null> {
	try {
		return (await request.json()) as T;
	} catch {
		return null;
	}
}

export function errorMessage(error: unknown, fallback = 'Something went wrong'): string {
	if (error instanceof GqlError) return error.message;
	if (error instanceof Error) return error.message;
	return fallback;
}

export function errorStatus(error: unknown): number {
	if (!(error instanceof GqlError)) return 502;
	switch (error.code) {
		case 'BAD_USER_INPUT':
			return 400;
		case 'UNAUTHENTICATED':
			return 401;
		case 'FORBIDDEN':
			return 403;
		case 'NOT_FOUND':
			return 404;
		case 'CONFLICT':
			return 409;
		case 'SERVICE_UNAVAILABLE':
			return 503;
		default:
			return 500;
	}
}

export function noStore<T>(body: T, status = 200): Response {
	return json(body, { status, headers: { 'cache-control': 'no-store' } });
}
