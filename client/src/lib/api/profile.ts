import type { SessionUser } from '#lib/game/types';

import { UPDATE_PROFILE_MUTATION } from './documents';
import type { SessionUserDto } from './dto';
import { gql } from './graphql';
import { mapSessionUser } from './mappers';

export async function requestUpdateProfile(
	name: string,
	avatar: string | null
): Promise<SessionUser> {
	const data = await gql<{ updateProfile: SessionUserDto }>(UPDATE_PROFILE_MUTATION, {
		name,
		avatar
	});
	return mapSessionUser(data.updateProfile);
}
