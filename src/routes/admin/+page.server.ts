import type { PageServerLoad } from './$types';
import { getServerConfig } from '#lib/server/config';
import { getAdminSnapshot, getDb } from '#lib/server/db';
import { getTreasuryStatus } from '#lib/server/treasury';

export const load: PageServerLoad = async ({ locals, platform }) => {
	const config = getServerConfig(platform);
	const base = {
		signedIn: Boolean(locals.user),
		wallet: locals.user?.wallet ?? null,
		authorized: locals.isAdmin,
		adminWalletConfigured: Boolean(config.adminWallet),
		treasuryAddressConfigured: Boolean(config.treasuryAddress || config.treasuryPrivateKey),
		network: config.network,
		configWarnings: [
			config.usingDefaultSecret ? 'AUTH_SECRET is using the development fallback.' : null,
			!config.adminWallet ? 'ADMIN_WALLET is not set, so nobody can access this panel.' : null,
			!config.treasuryAddress && !config.treasuryPrivateKey
				? 'No treasury address or signing key is configured.'
				: null,
			!config.treasuryPrivateKey ? 'No treasury signing key, withdrawals are disabled.' : null
		].filter((warning): warning is string => warning !== null)
	};

	if (!locals.isAdmin) {
		return {
			...base,
			snapshot: null,
			treasury: null,
			stakeLamports: config.stakeLamports,
			feeBps: config.feeBps,
			durationSeconds: config.durationSeconds,
			serverNow: Date.now()
		};
	}

	const db = getDb(platform);
	const [snapshot, treasury] = await Promise.all([
		getAdminSnapshot(db),
		getTreasuryStatus(db, config)
	]);

	return {
		...base,
		snapshot,
		treasury,
		stakeLamports: config.stakeLamports,
		feeBps: config.feeBps,
		durationSeconds: config.durationSeconds,
		serverNow: Date.now()
	};
};
