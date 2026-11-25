import { createAvatar } from '@dicebear/core';
import { create, meta, schema } from '@dicebear/bottts';

const bottts = { create, meta, schema };

const CACHE_LIMIT = 400;
const cache = new Map<string, string>();

/** Stable DiceBear bottts avatar for a player handle. */
export function avatarDataUri(seed: string, size = 24): string {
	const key = `${size}:${seed}`;
	const cached = cache.get(key);
	if (cached) return cached;

	const uri = createAvatar(bottts, {
		seed,
		size,
		radius: 50,
		scale: 92
	}).toDataUri();

	if (cache.size >= CACHE_LIMIT) cache.clear();
	cache.set(key, uri);
	return uri;
}
