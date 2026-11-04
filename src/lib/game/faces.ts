const WIN_FACES = [
	'/faces/win/face-win-coomer.webp',
	'/faces/win/face-win-boomer.webp',
	'/faces/win/face-win-soy.webp'
];
const LOSE_FACES = [
	'/faces/lose/face-lose-cry.webp',
	'/faces/lose/face-lose-doomer.webp',
	'/faces/lose/face-lose-bogdanoff.webp',
	'/faces/lose/face-lose-rage.webp',
	'/faces/lose/face-lose-cope.webp'
];
const FLAT_FACES = [
	'/faces/flat/face-flat-wojak.webp',
	'/faces/flat/face-flat-soy.webp',
	'/faces/flat/face-flat-pepe.webp',
	'/faces/flat/face-smirk.webp'
];

export interface BetFaces {
	winFace: string;
	loseFace: string;
	flatFace: string;
}

function hash(value: string): number {
	let result = 2166136261;
	for (let i = 0; i < value.length; i += 1) {
		result ^= value.charCodeAt(i);
		result = Math.imul(result, 16777619);
	}
	return result >>> 0;
}

/** Picks a stable set of reaction faces for a bet id. */
export function facesFor(id: string): BetFaces {
	const positive = hash(id);
	return {
		winFace: WIN_FACES[positive % WIN_FACES.length],
		loseFace: LOSE_FACES[(positive >>> 3) % LOSE_FACES.length],
		flatFace: FLAT_FACES[(positive >>> 7) % FLAT_FACES.length]
	};
}
