import type { ClientWithWallet, WalletPluginConfig } from '@solana/kit-plugin-wallet';
import type { PublicConfig } from '#lib/game/types';

export type WalletClient = ClientWithWallet;
export type WalletInfo = ReturnType<WalletClient['wallet']['getState']>['wallets'][number];

const CHAINS: Record<PublicConfig['network'], WalletPluginConfig['chain']> = {
	mainnet: 'solana:mainnet',
	devnet: 'solana:devnet',
	testnet: 'solana:testnet',
	localnet: 'solana:localnet'
};

export function chainForNetwork(network: PublicConfig['network']): WalletPluginConfig['chain'] {
	return CHAINS[network] ?? CHAINS.mainnet;
}

/**
 * Builds a Kit client whose wallet namespace discovers every Wallet Standard
 * wallet that advertises the current chain. No per-wallet adapter packages are
 * involved, and discovery stays live as wallets register after load.
 */
export async function createWalletClient(network: PublicConfig['network']): Promise<WalletClient> {
	const [{ createClient }, { walletWithoutSigner }] = await Promise.all([
		import('@solana/kit'),
		import('@solana/kit-plugin-wallet')
	]);
	return createClient().use(walletWithoutSigner({ chain: chainForNetwork(network) }));
}

export function bytesToBase64(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

export function friendlyWalletError(error: unknown): string {
	const candidate = error as { message?: string; error?: { message?: string }; name?: string };
	if (candidate?.name === 'AbortError') return 'Wallet request cancelled';
	const message = candidate?.error?.message ?? candidate?.message ?? 'Wallet connection failed';
	if (/reject|cancel|denied|abort/i.test(message)) return 'Signature request cancelled';
	return message.slice(0, 180);
}
