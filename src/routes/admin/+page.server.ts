import type { PageServerLoad } from './$types';
import { getServerConfig } from '#lib/server/config';
import { getAdminSnapshot, getDb } from '#lib/server/db';
import { getTreasuryStatus } from '#lib/server/treasury';

export const load: PageServerLoad = async ({ locals }) => {
	const config = getServerConfig();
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
			!config.treasuryPrivateKey ? 'No treasury signing key, withdrawals are disabled.' : null,
			!config.rinuMint ? 'RINU_MINT is not set, so live deposits are disabled.' : null,
			!config.rinuDecimalsConfigured
				? 'RINU_DECIMALS is not set; falling back to 6 decimals.'
				: null
		].filter((warning): warning is string => warning !== null)
	};

	if (!locals.isAdmin) {
		return {
			...base,
			snapshot: null,
			treasury: null,
			stakeAmount: config.stakeAmount,
			durationSeconds: config.durationSeconds,
			tokenDecimals: config.rinuDecimals,
			tokenSymbol: 'RINU',
			serverNow: Date.now()
		};
	}

	const db = getDb();
	const [snapshot, treasury] = await Promise.all([
		getAdminSnapshot(db),
		getTreasuryStatus(db, config)
	]);

	return {
		...base,
		snapshot,
		treasury,
		stakeAmount: config.stakeAmount,
		durationSeconds: config.durationSeconds,
		tokenDecimals: config.rinuDecimals,
		tokenSymbol: 'RINU',
		serverNow: Date.now()
	};
};
