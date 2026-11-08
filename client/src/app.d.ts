declare global {
	namespace App {
		interface Locals {
			/** Wallet resolved from the session cookie, when present. */
			wallet?: string;
		}
	}
}

export {};
