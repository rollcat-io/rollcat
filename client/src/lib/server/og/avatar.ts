import { loadImage, type Image } from '@napi-rs/canvas';

import { avatarDataUri } from '#lib/game/avatar';
import { backendBase } from '#lib/server/backend';
import { loadBufferImage } from './assets';

const AVATAR_ID = /^[0-9a-f]{64}$/;
const cache = new Map<string, Promise<Image>>();

function fallback(name: string): Promise<Image> {
	const key = `fallback:${name.toLowerCase()}`;
	const cached = cache.get(key);
	if (cached) return cached;
	const pending = loadImage(avatarDataUri(name, 256));
	cache.set(key, pending);
	return pending;
}

/** Loads a content-addressed avatar, falling back to the Croodles handle. */
export async function loadAvatarImage(
	avatarId: string | null | undefined,
	name: string,
	fetchFn: typeof globalThis.fetch
): Promise<Image> {
	if (!avatarId || !AVATAR_ID.test(avatarId)) return fallback(name);
	const cached = cache.get(avatarId);
	if (cached) return cached;

	const pending = (async () => {
		try {
			const response = await fetchFn(`${backendBase()}/avatars/${avatarId}`, {
				signal: AbortSignal.timeout(1800)
			});
			if (!response.ok) return fallback(name);
			return await loadBufferImage(Buffer.from(await response.arrayBuffer()));
		} catch {
			return fallback(name);
		}
	})();

	cache.set(avatarId, pending);
	return pending;
}
