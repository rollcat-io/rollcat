import type { UserRow } from '#lib/server/db';

declare global {
	namespace App {
		interface Platform {
			env: Env;
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties;
		}

		interface Locals {
			user?: UserRow;
			wallet?: string;
			isAdmin: boolean;
		}
	}
}

export {};
