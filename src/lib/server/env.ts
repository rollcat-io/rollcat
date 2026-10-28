import { env as cloudflareEnv } from 'cloudflare:workers';

/**
 * SvelteKit's Cloudflare adapter initializes the Worker with the real bindings
 * via `cloudflare:workers`. `event.platform` is not populated by this adapter,
 * so this module is the single place where bindings are read.
 */
export function getRuntimeEnv(platform?: App.Platform): Record<string, unknown> {
	const fromPlatform = platform?.env as unknown as Record<string, unknown> | undefined;
	if (fromPlatform) return fromPlatform;
	return cloudflareEnv as unknown as Record<string, unknown>;
}
