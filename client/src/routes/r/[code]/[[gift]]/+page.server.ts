import type { PageServerLoad } from './$types';

import {
	formatLamports,
	gamePath,
	invitePath,
	ogImagePath,
	ogVersion,
	type OgKind
} from '#lib/og/links';
import { loadReferralPreview } from '#lib/server/referral-preview';

export const load: PageServerLoad = async ({ params, url }) => {
	const code = params.code?.trim() ?? '';
	const gift = params.gift?.trim() || null;
	const preview = code ? await loadReferralPreview(code, gift) : null;
	const giftInfo = preview?.gift ?? null;
	const giftActive = Boolean(giftInfo && !giftInfo.claimed);
	const canonicalCode = preview?.name ?? code;
	const canonicalGift = giftInfo?.code ?? null;
	const shareUrl = new URL(invitePath(canonicalCode, canonicalGift), url.origin).href;

	const kind: OgKind = giftActive ? 'gift' : preview ? 'invite' : 'normal';
	const imagePath = ogImagePath(kind, canonicalCode, giftActive ? giftInfo?.code : null);
	const version = preview ? ogVersion(preview.name, preview.avatar) : '0';
	const image = new URL(`${imagePath}?v=${version}`, url.origin).href;

	const amount = giftInfo ? formatLamports(giftInfo.amount) : null;
	const title =
		preview && giftActive && amount
			? `${preview.name} sent you ${amount} SOL`
			: preview
				? `${preview.name} invited you to ROLLCAT`
				: 'ROLLCAT — call the next 5 seconds';
	const description =
		preview && giftActive && amount
			? `A ${amount} SOL gift is waiting. Play ROLLCAT to claim it.`
			: 'Roll with the cat. Call SOL up or down in 5 seconds. 2x if you are right.';

	let notice: string | null = null;
	if (gift && preview && !giftInfo) {
		notice = 'That gift link is not valid for this invite.';
	} else if (giftInfo?.claimed) {
		notice = `Gift ${giftInfo.code} was already claimed.`;
	}

	return {
		code,
		gift,
		preview,
		giftInfo,
		notice,
		playHref: preview ? gamePath(preview.name, giftActive ? giftInfo?.code : null) : '/',
		seo: {
			title,
			description,
			image,
			url: shareUrl,
			canonical: shareUrl,
			imageAlt: title
		}
	};
};
