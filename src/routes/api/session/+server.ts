import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { toSessionUser } from '#lib/server/db';

export const GET: RequestHandler = async ({ locals }) => {
	return json(
		{
			user: locals.user ? toSessionUser(locals.user) : null,
			isAdmin: locals.isAdmin,
			serverNow: Date.now()
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};
