import { json } from '@sveltejs/kit';

export class ApiError extends Error {
	status: number;
	extra?: Record<string, unknown>;

	constructor(status: number, message: string, extra?: Record<string, unknown>) {
		super(message);
		this.status = status;
		this.extra = extra;
	}
}

export function apiError(error: unknown, fallback = 'Something went wrong'): Response {
	if (error instanceof ApiError) {
		return json({ error: error.message, ...error.extra }, { status: error.status });
	}
	console.error(error);
	return json({ error: fallback }, { status: 500 });
}

export async function readJson<T>(request: Request): Promise<T> {
	try {
		return (await request.json()) as T;
	} catch {
		throw new ApiError(400, 'Invalid JSON body');
	}
}

export function requireString(value: unknown, name: string, maxLength = 200): string {
	if (typeof value !== 'string' || !value.trim()) {
		throw new ApiError(400, `${name} is required`);
	}
	if (value.length > maxLength) {
		throw new ApiError(400, `${name} is too long`);
	}
	return value.trim();
}
