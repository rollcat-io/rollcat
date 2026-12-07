import type { RequestHandler } from './$types';

import { humanizeCode } from '#lib/og/links';
import { loadReferralPreview } from '#lib/server/referral-preview';
import { loadAvatarImage } from '#lib/server/og/avatar';
import { renderOgImage } from '#lib/server/og/render';
import { pngResponse } from '#lib/server/og/response';

export const GET: RequestHandler = async ({ params, fetch }) => {
	const code = params.code.slice(0, 64);
	const gift = params.gift.slice(0, 64);
	const preview = await loadReferralPreview(code, gift);
	const name = preview?.name ?? humanizeCode(code);
	const avatar = await loadAvatarImage(preview?.avatar ?? null, name, fetch);

	const png = await renderOgImage({
		kind: 'gift',
		name,
		avatar,
		amountLamports: preview?.gift?.amount ?? null
	});
	return pngResponse(png);
};
