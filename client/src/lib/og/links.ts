export type OgKind = 'normal' | 'invite' | 'gift';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** `/r/tom` or `/r/tom/jim`. */
export function invitePath(code: string, gift?: string | null): string {
	const base = `/r/${encodeURIComponent(code)}`;
	return gift ? `${base}/${encodeURIComponent(gift)}` : base;
}

/** The game URL that carries the referral into the auth flow. */
export function gamePath(code?: string | null, gift?: string | null): string {
	const params = new URLSearchParams();
	if (code) params.set('ref', code);
	if (gift) params.set('gift', gift);
	const query = params.toString();
	return query ? `/?${query}` : '/';
}

export function ogImagePath(kind: OgKind, code?: string | null, gift?: string | null): string {
	if (kind === 'normal') return '/og/normal';
	if (!code) return '/og/normal';
	if (kind === 'invite' || !gift) return `/og/invite/${encodeURIComponent(code)}`;
	return `/og/gift/${encodeURIComponent(code)}/${encodeURIComponent(gift)}`;
}

/** Human-friendly fallback when a code is not in the database yet. */
export function humanizeCode(code: string): string {
	return code.replace(/[-_]+/g, ' ').trim().toUpperCase() || 'ROLLCAT';
}

/** Exact lamport formatting without going through a lossy float. */
export function formatLamports(amount: string | bigint, decimals = 9): string {
	let value: bigint;
	try {
		value = typeof amount === 'bigint' ? amount : BigInt(amount);
	} catch {
		return '0';
	}
	if (value < 0n) return `-${formatLamports(-value, decimals)}`;
	const base = 10n ** BigInt(decimals);
	const whole = value / base;
	const fraction = (value % base).toString().padStart(decimals, '0').replace(/0+$/, '');
	return fraction ? `${whole}.${fraction}` : whole.toString();
}

/** Cache-busting token for rendered images after a profile change. */
export function ogVersion(name: string, avatarId: string | null | undefined): string {
	const input = `${name.toLowerCase()}:${avatarId ?? ''}`;
	let hash = 5381;
	for (let index = 0; index < input.length; index += 1) {
		hash = ((hash << 5) + hash + input.charCodeAt(index)) >>> 0;
	}
	return hash.toString(36);
}
