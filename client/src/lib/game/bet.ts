import type { Direction, GameMode, GameView } from './types';
import { facesFor, type BetFaces } from './faces';

export interface ActiveBet extends BetFaces {
	id: string;
	/** Capability token for the live game subscription. */
	subscriptionToken?: string;
	mode: GameMode;
	direction: Direction;
	stakeUnits: number;
	debitUnits: number;
	startTs: number;
	endTs: number;
	entryPrice: number;
}

export interface DemoBetInput {
	id: string;
	direction: Direction;
	stakeUnits: number;
	debitUnits: number;
	startTs: number;
	endTs: number;
	entryPrice: number;
}

export function createDemoBet(input: DemoBetInput): ActiveBet {
	return {
		id: input.id,
		mode: 'demo',
		direction: input.direction,
		stakeUnits: input.stakeUnits,
		debitUnits: input.debitUnits,
		startTs: input.startTs,
		endTs: input.endTs,
		entryPrice: input.entryPrice,
		...facesFor(input.id)
	};
}

export function liveBetFromGame(game: GameView): ActiveBet {
	return {
		id: game.id,
		subscriptionToken: game.subscriptionToken,
		mode: 'live',
		direction: game.direction,
		stakeUnits: game.stakeUnits,
		debitUnits: game.debitUnits,
		startTs: game.startTs,
		endTs: game.endTs,
		entryPrice: game.startPrice,
		...facesFor(game.id)
	};
}
