import type { RequestHandler } from './$types';

import { renderOgImage } from '#lib/server/og/render';
import { pngResponse } from '#lib/server/og/response';

/** Backwards-compatible static-looking card; the generator is the source. */
export const GET: RequestHandler = async () => {
	const png = await renderOgImage({
		kind: 'normal',
		name: 'ROLLCAT',
		avatar: null,
		amountLamports: null
	});
	return pngResponse(png);
};
