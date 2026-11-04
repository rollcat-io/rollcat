import type { GameStatus, ResultFlash } from './types';
import type { ActiveBet } from './bet';
import { isFlatline } from './economics';

/** Builds the flash shown the instant a round resolves. */
export function buildResultFlash(
	bet: ActiveBet,
	status: GameStatus,
	payoutLamports: number,
	endPrice: number | null,
	at = Date.now()
): ResultFlash {
	const flatline = isFlatline(status, bet.entryPrice, endPrice);
	return {
		status,
		direction: bet.direction,
		stakeLamports: bet.stakeLamports,
		payoutLamports,
		debitLamports: bet.debitLamports,
		startPrice: bet.entryPrice,
		endPrice,
		face:
			status === 'won' ? bet.winFace : status === 'lost' && !flatline ? bet.loseFace : bet.flatFace,
		at
	};
}
