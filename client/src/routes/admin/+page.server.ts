import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

import { DEMO_MODE } from '$app/env/private';
import { ADMIN_BASE_QUERY, ADMIN_OVERVIEW_QUERY } from '#lib/api/documents';
import type { AdminBaseDto, AdminOverviewDto } from '#lib/api/dto';
import { mapAdminOverview, mapConfig, mapServerInfo, mapSessionUser } from '#lib/api/mappers';
import { TOKEN_COOKIE } from '#lib/server/auth';
import { serverGql } from '#lib/server/backend';

export const load: PageServerLoad = async ({ cookies }) => {
	if (DEMO_MODE) throw redirect(307, '/');

	const token = cookies.get(TOKEN_COOKIE) ?? null;
	const base = await serverGql<AdminBaseDto>(ADMIN_BASE_QUERY, undefined, token);
	const config = mapConfig(base.config);
	const serverInfo = mapServerInfo(base.serverInfo);
	const session = base.me ? mapSessionUser(base.me.user) : null;
	const authorized = Boolean(base.me?.isAdmin);

	let snapshot = null;
	let treasury = null;
	if (authorized) {
		const overview = await serverGql<{ adminOverview: AdminOverviewDto }>(
			ADMIN_OVERVIEW_QUERY,
			undefined,
			token
		);
		const mapped = mapAdminOverview(overview.adminOverview);
		snapshot = mapped.snapshot;
		treasury = mapped.treasury;
	}

	return {
		signedIn: Boolean(session),
		session,
		wallet: session?.wallet ?? null,
		authorized,
		adminWalletConfigured: serverInfo.adminWalletConfigured,
		treasuryAddressConfigured: serverInfo.treasuryConfigured,
		network: serverInfo.network,
		configWarnings: serverInfo.warnings,
		snapshot,
		treasury,
		stakeAmount: config.stakeAmount,
		durationSeconds: config.durationSeconds,
		withdrawFee: config.withdrawFee,
		withdrawFeeBps: config.withdrawFeeBps,
		referralFeeBps: config.referralFeeBps,
		decimals: config.decimals,
		serverNow: Date.now()
	};
};
