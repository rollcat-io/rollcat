import type { BaseMessageSignerWalletAdapter } from '@solana/wallet-adapter-base';

export interface AdapterMeta {
	name: string;
	icon: string;
	url: string;
	readyState: string;
}

export interface LoadedAdapters {
	adapters: Map<string, BaseMessageSignerWalletAdapter>;
	available: AdapterMeta[];
}

const READY_ORDER: Record<string, number> = {
	Installed: 0,
	Loadable: 1,
	NotDetected: 2,
	Unsupported: 3
};

export function bytesToBase64(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

export function friendlyWalletError(error: unknown): string {
	const candidate = error as { message?: string; error?: { message?: string } };
	const message = candidate?.error?.message ?? candidate?.message ?? 'Wallet connection failed';
	if (/reject|cancel|denied/i.test(message)) return 'Signature request cancelled';
	return message.slice(0, 180);
}

export async function loadAdapters(): Promise<LoadedAdapters> {
	const [phantomModule, solflareModule] = await Promise.all([
		import('@solana/wallet-adapter-phantom'),
		import('@solana/wallet-adapter-solflare')
	]);
	const instances: BaseMessageSignerWalletAdapter[] = [
		new phantomModule.PhantomWalletAdapter() as unknown as BaseMessageSignerWalletAdapter,
		new solflareModule.SolflareWalletAdapter() as unknown as BaseMessageSignerWalletAdapter
	];

	const adapters = new Map<string, BaseMessageSignerWalletAdapter>();
	for (const adapter of instances) {
		if (adapter.readyState === 'Unsupported') continue;
		adapters.set(adapter.name, adapter);
	}
	const available = [...adapters.values()]
		.sort((a, b) => (READY_ORDER[a.readyState] ?? 9) - (READY_ORDER[b.readyState] ?? 9))
		.map((adapter) => ({
			name: adapter.name,
			icon: adapter.icon,
			url: adapter.url,
			readyState: adapter.readyState
		}));

	return { adapters, available };
}
