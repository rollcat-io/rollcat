import type { GameStatus, ResultFlash } from './types';
import type { ActiveBet } from './bet';
import { isFlatline } from './economics';

/** Builds the flash shown the instant a round resolves. */
export function buildResultFlash(
	bet: ActiveBet,
	status: GameStatus,
	payoutUnits: number,
	endPrice: number | null,
	at = Date.now()
): ResultFlash {
	const flatline = isFlatline(status, bet.entryPrice, endPrice);
	return {
		status,
		direction: bet.direction,
		stakeUnits: bet.stakeUnits,
		payoutUnits,
		debitUnits: bet.debitUnits,
		startPrice: bet.entryPrice,
		endPrice,
		face:
			status === 'won' ? bet.winFace : status === 'lost' && !flatline ? bet.loseFace : bet.flatFace,
		at
	};
}
