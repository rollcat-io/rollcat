import type { PlayDisabledReason } from '#lib/game/types';
import type { ServerConfig } from './config';
import { getSetting, getSolvencyNumbers, type Db } from './db';
import { getTokenBalance, resolveTreasuryAddress, treasuryKeyMatchesAddress } from './solana';

export interface TreasuryStatus {
	address: string | null;
	/** Treasury RINU balance in base units. */
	balanceUnits: number | null;
	liabilitiesUnits: number;
	pendingPotentialUnits: number;
	bufferUnits: number;
	requiredUnits: number;
	surplusUnits: number | null;
	paused: boolean;
	playEnabled: boolean;
	reason: PlayDisabledReason;
	keyConfigured: boolean;
	keyMatchesAddress: boolean | null;
}

export async function getTreasuryStatus(
	db: Db,
	config: ServerConfig,
	options: { prospectiveOutcomeUnits?: number } = {}
): Promise<TreasuryStatus> {
	const [pausedValue, solvency] = await Promise.all([
		getSetting(db, 'game_enabled', '1'),
		getSolvencyNumbers(db)
	]);
	const paused = pausedValue === '0';
	const address = resolveTreasuryAddress(config);
	const balance =
		address && config.rinuMint ? await getTokenBalance(config, address, config.rinuMint) : null;
	const keyConfigured = Boolean(config.treasuryPrivateKey);
	const mintConfigured = Boolean(config.rinuMint);

	const required =
		solvency.liabilities +
		solvency.pendingPotential +
		Math.max(0, options.prospectiveOutcomeUnits ?? 0) +
		config.solvencyBufferAmount;

	let reason: PlayDisabledReason = null;
	if (paused) reason = 'paused';
	else if (!address || !mintConfigured) reason = 'treasury_unconfigured';
	else if (balance === null) reason = 'rpc_unavailable';
	else if (balance < required) reason = 'treasury_low';

	return {
		address,
		balanceUnits: balance,
		liabilitiesUnits: solvency.liabilities,
		pendingPotentialUnits: solvency.pendingPotential,
		bufferUnits: config.solvencyBufferAmount,
		requiredUnits: required,
		surplusUnits: balance === null ? null : balance - required,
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
			return 'Treasury wallet or RINU mint is not configured';
		case 'treasury_low':
			return 'House balance too low for payouts';
		case 'rpc_unavailable':
			return 'Solana RPC is unavailable';
		default:
			return '';
	}
}
