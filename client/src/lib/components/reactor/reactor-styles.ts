import type { ReactorTone } from './reactions';

export function frameClass(tone: ReactorTone): string {
	if (tone === 'win') {
		return 'shadow-[0_0_0_1px_rgba(61,255,192,0.35),0_18px_50px_rgba(0,0,0,0.65),0_0_46px_rgba(61,255,192,0.28)]';
	}
	if (tone === 'lose') {
		return 'shadow-[0_0_0_1px_rgba(255,46,136,0.32),0_18px_50px_rgba(0,0,0,0.65),0_0_46px_rgba(255,46,136,0.24)]';
	}
	return 'shadow-[0_0_0_1px_rgba(255,216,77,0.32),0_18px_50px_rgba(0,0,0,0.65),0_0_46px_rgba(255,216,77,0.22)]';
}

export function bubbleToneClass(tone: ReactorTone): string {
	if (tone === 'win') return 'border-neon/35 text-neon';
	if (tone === 'lose') return 'border-hot/35 text-hot';
	return 'border-flat/35 text-flat';
}

export function tailStrokeClass(tone: ReactorTone): string {
	if (tone === 'win') return 'stroke-[rgba(61,255,192,0.35)]';
	if (tone === 'lose') return 'stroke-[rgba(255,46,136,0.35)]';
	return 'stroke-[rgba(255,216,77,0.35)]';
}

export function haloClass(tone: ReactorTone): string {
	if (tone === 'win') return 'bg-[radial-gradient(circle,rgba(61,255,192,0.26),transparent_66%)]';
	if (tone === 'lose') return 'bg-[radial-gradient(circle,rgba(255,46,136,0.24),transparent_66%)]';
	return 'bg-[radial-gradient(circle,rgba(255,216,77,0.2),transparent_66%)]';
}

export function chipToneClass(tone: ReactorTone): string {
	if (tone === 'win') return 'border-neon/30 bg-neon/7 text-neon';
	if (tone === 'lose') return 'border-hot/30 bg-hot/7 text-hot';
	return 'border-flat/30 bg-flat/7 text-flat';
}
