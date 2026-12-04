import type { GiftInvite, GiftInviteResult, ReferralInfo } from '#lib/game/types';

import { CREATE_GIFT_INVITE_MUTATION, REFERRAL_INFO_QUERY } from './documents';
import type { GiftInviteDto, GiftInviteResultDto, ReferralInfoDto } from './dto';
import { gql } from './graphql';
import { toUnits } from './mappers';

export function mapGiftInvite(dto: GiftInviteDto): GiftInvite {
	return {
		code: dto.code,
		amountUnits: toUnits(dto.amount),
		claimed: dto.claimed,
		claimedBy: dto.claimedBy,
		createdAt: dto.createdAt
	};
}

export async function requestReferralInfo(): Promise<ReferralInfo> {
	const data = await gql<{ referralInfo: ReferralInfoDto }>(REFERRAL_INFO_QUERY);
	const info = data.referralInfo;
	return {
		code: info.code,
		feeBps: info.feeBps,
		referred: info.referred,
		solEarnedUnits: toUnits(info.solEarned),
		catEarnedUnits: toUnits(info.catEarned),
		giftInvites: info.giftInvites.map(mapGiftInvite)
	};
}

export async function createGiftInvite(
	code: string,
	amountUnits: number
): Promise<GiftInviteResult> {
	const data = await gql<{ createGiftInvite: GiftInviteResultDto }>(CREATE_GIFT_INVITE_MUTATION, {
		code,
		amount: String(amountUnits)
	});
	const result = data.createGiftInvite;
	return {
		invite: mapGiftInvite(result.invite),
		balanceUnits: toUnits(result.balance),
		solBalanceUnits: toUnits(result.solBalance),
		catBalanceUnits: toUnits(result.catBalance)
	};
}
