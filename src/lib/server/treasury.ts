import type { PlayDisabledReason } from '#lib/game/types';
import type { ServerConfig } from './config';
import { getSetting, getSolvencyNumbers, type Db } from './db';
import { getSolanaBalance, resolveTreasuryAddress, treasuryKeyMatchesAddress } from './solana';

export interface TreasuryStatus {
	address: string | null;
	balanceLamports: number | null;
	liabilitiesLamports: number;
	pendingPotentialLamports: number;
	bufferLamports: number;
	requiredLamports: number;
	surplusLamports: number | null;
	paused: boolean;
	playEnabled: boolean;
	reason: PlayDisabledReason;
	keyConfigured: boolean;
	keyMatchesAddress: boolean | null;
}

export async function getTreasuryStatus(
	db: Db,
	config: ServerConfig,
	options: { prospectiveOutcomeLamports?: number } = {}
): Promise<TreasuryStatus> {
	const [pausedValue, solvency] = await Promise.all([
		getSetting(db, 'game_enabled', '1'),
		getSolvencyNumbers(db)
	]);
	const paused = pausedValue === '0';
	const address = resolveTreasuryAddress(config);
	const balance = address ? await getSolanaBalance(config, address) : null;
	const keyConfigured = Boolean(config.treasuryPrivateKey);

	const required =
		solvency.liabilities +
		solvency.pendingPotential +
		Math.max(0, options.prospectiveOutcomeLamports ?? 0) +
		config.solvencyBufferLamports;

	let reason: PlayDisabledReason = null;
	if (paused) reason = 'paused';
	else if (!address) reason = 'treasury_unconfigured';
	else if (balance === null) reason = 'rpc_unavailable';
	else if (balance < required) reason = 'treasury_low';

	return {
		address,
		balanceLamports: balance,
		liabilitiesLamports: solvency.liabilities,
		pendingPotentialLamports: solvency.pendingPotential,
		bufferLamports: config.solvencyBufferLamports,
		requiredLamports: required,
		surplusLamports: balance === null ? null : balance - required,
		paused,
		playEnabled: reason === null,
		reason,
		keyConfigured,
		keyMatchesAddress: treasuryKeyMatchesAddress(config)
	};
}

export function describeDisabledReason(reason: PlayDisabledReason): string {
	switch (reason) {
		case 'paused':
			return 'Live play is paused';
		case 'treasury_unconfigured':
			return 'Treasury wallet is not configured';
		case 'treasury_low':
			return 'House balance too low for payouts';
		case 'rpc_unavailable':
			return 'Solana RPC is unavailable';
		default:
			return '';
	}
}
