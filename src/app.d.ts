import type { UserRow } from '#lib/server/db';

declare global {
	namespace App {
		interface Locals {
			user?: UserRow;
			wallet?: string;
			isAdmin: boolean;
		}
	}
}

export {};
