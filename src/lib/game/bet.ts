import type { Direction, GameMode, GameView } from './types';
import { facesFor, type BetFaces } from './faces';

export interface ActiveBet extends BetFaces {
	id: string;
	mode: GameMode;
	direction: Direction;
	stakeLamports: number;
	debitLamports: number;
	startTs: number;
	endTs: number;
	entryPrice: number;
}

export interface DemoBetInput {
	id: string;
	direction: Direction;
	stakeLamports: number;
	debitLamports: number;
	startTs: number;
	endTs: number;
	entryPrice: number;
}

export function createDemoBet(input: DemoBetInput): ActiveBet {
	return {
		id: input.id,
		mode: 'demo',
		direction: input.direction,
		stakeLamports: input.stakeLamports,
		debitLamports: input.debitLamports,
		startTs: input.startTs,
		endTs: input.endTs,
		entryPrice: input.entryPrice,
		...facesFor(input.id)
	};
}

export function liveBetFromGame(game: GameView): ActiveBet {
	return {
		id: game.id,
		mode: 'live',
		direction: game.direction,
		stakeLamports: game.stakeLamports,
		debitLamports: game.debitLamports,
		startTs: game.startTs,
		endTs: game.endTs,
		entryPrice: game.startPrice,
		...facesFor(game.id)
	};
}
