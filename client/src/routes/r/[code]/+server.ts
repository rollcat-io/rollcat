import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Human-friendly referral links: /r/<code> forwards to the game with the code filled in. */
export const GET: RequestHandler = async ({ params }) => {
	redirect(307, `/?ref=${encodeURIComponent(params.code)}`);
};
