declare global {
	namespace App {
		interface Locals {
			/** Wallet resolved from the session cookie, when present. */
			wallet?: string;
		}
	}
}

declare module '*?inline' {
	const source: string;
	export default source;
}

export {};
