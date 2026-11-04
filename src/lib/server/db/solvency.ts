import type { Db } from './connection';

export async function getSolvencyNumbers(
	db: Db
): Promise<{ liabilities: number; pendingPotential: number }> {
	const row = db
		.prepare<[], { liabilities: number; pending_potential: number }>(
			`SELECT
				(SELECT COALESCE(SUM(balance_lamports), 0) FROM users) AS liabilities,
				(SELECT COALESCE(SUM(stake_lamports * 2), 0) FROM games WHERE status = 'pending') AS pending_potential`
		)
		.get();
	return {
		liabilities: Number(row?.liabilities ?? 0),
		pendingPotential: Number(row?.pending_potential ?? 0)
	};
}
