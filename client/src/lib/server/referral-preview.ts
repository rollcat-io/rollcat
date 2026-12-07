import { REFERRAL_PREVIEW_QUERY } from '#lib/api/documents';
import type { ReferralPreviewDto } from '#lib/api/dto';
import { serverGql } from '#lib/server/backend';

export interface GiftPreview {
	code: string;
	amount: string;
	claimed: boolean;
}

export interface ReferralPreview {
	name: string;
	avatar: string | null;
	gift: GiftPreview | null;
}

/**
 * Resolves the public invite data used by the landing page and OG renderer.
 * A missing or unreachable API is not a page error: callers render a generic
 * invite instead.
 */
export async function loadReferralPreview(
	code: string,
	gift?: string | null
): Promise<ReferralPreview | null> {
	const normalizedCode = code.trim().slice(0, 64);
	if (!normalizedCode) return null;
	const normalizedGift = gift?.trim().slice(0, 64) || null;

	try {
		const data = await serverGql<{ referralPreview: ReferralPreviewDto | null }>(
			REFERRAL_PREVIEW_QUERY,
			{ code: normalizedCode, gift: normalizedGift },
			null,
			AbortSignal.timeout(2500)
		);
		const preview = data.referralPreview;
		if (!preview) return null;
		return {
			name: preview.name,
			avatar: preview.avatar,
			gift: preview.gift
				? {
						code: preview.gift.code,
						amount: String(preview.gift.amount),
						claimed: preview.gift.claimed
					}
				: null
		};
	} catch (error) {
		console.error('Could not load referral preview', error);
		return null;
	}
}
