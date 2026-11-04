export type ReactorTone = 'win' | 'lose' | 'flat';

const REACTIONS = {
	win: ['LFG', 'SEND IT', 'SO BACK', 'GG'],
	lose: ['IT IS OVER', 'COOKED', 'PAPER HANDS', 'COPE'],
	flat: ['SIDEWAYS', 'FLAT.', 'NOTHING']
} as const;

function hash(text: string): number {
	let value = 2166136261;
	for (let i = 0; i < text.length; i += 1) {
		value ^= text.charCodeAt(i);
		value = Math.imul(value, 16777619);
	}
	return value >>> 0;
}

/** Picks a stable reaction line for the current bet or result. */
export function reactionBubble(seed: string, tone: ReactorTone): string {
	const options = REACTIONS[tone];
	if (!seed) return options[0];
	return options[hash(seed) % options.length];
}
