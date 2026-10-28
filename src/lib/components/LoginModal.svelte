<script lang="ts">
	import { onMount } from 'svelte';
	import type { AuthStore } from '#lib/stores/auth.svelte';
	import Modal from './Modal.svelte';

	let {
		auth,
		onAuthenticated
	}: {
		auth: AuthStore;
		onAuthenticated?: () => void | Promise<void>;
	} = $props();

	onMount(() => {
		void auth.initAdapters();
	});

	async function connect(name: string): Promise<void> {
		const ok = await auth.connectWallet(name);
		if (ok) await onAuthenticated?.();
	}

	function statusLabel(state: string): string {
		if (state === 'Installed') return 'DETECTED';
		if (state === 'Loadable') return 'OPEN';
		return 'INSTALL';
	}
</script>

<Modal title="CONNECT WALLET" onclose={() => auth.closeModal()}>
	<div class="wallets">
		{#if !auth.adaptersReady}
			<div class="loading">LOOKING FOR WALLETS…</div>
		{:else}
			{#each auth.available as wallet (wallet.name)}
				{#if wallet.readyState === 'NotDetected'}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<a class="wallet missing" href={wallet.url} target="_blank" rel="noreferrer">
						<img src={wallet.icon} alt="" />
						<span class="info">
							<span class="name">{wallet.name}</span>
							<span class="state">{statusLabel(wallet.readyState)}</span>
						</span>
						<span class="cta">GET</span>
					</a>
				{:else}
					<button
						type="button"
						class="wallet"
						onclick={() => connect(wallet.name)}
						disabled={auth.connecting}
					>
						<img src={wallet.icon} alt="" />
						<span class="info">
							<span class="name">{wallet.name}</span>
							<span class="state">{statusLabel(wallet.readyState)}</span>
						</span>
						<span class="cta">{auth.connecting ? '…' : 'CONNECT'}</span>
					</button>
				{/if}
			{/each}
			{#if auth.available.length === 0}
				<div class="loading">NO SOLANA WALLET FOUND</div>
			{/if}
		{/if}
	</div>

	{#if auth.error}
		<div class="error" role="alert">{auth.error}</div>
	{/if}

	<p class="note">Sign a message to log in. No transaction, no fees.</p>
</Modal>

<style>
	.wallets {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.wallet {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		padding: 10px 12px;
		border-radius: 12px;
		border: 1px solid rgba(255, 255, 255, 0.09);
		background: rgba(255, 255, 255, 0.025);
		color: #edf0ff;
		text-decoration: none;
		cursor: pointer;
		transition:
			border-color 0.18s,
			background 0.18s,
			transform 0.18s;
	}
	.wallet:hover:not(:disabled) {
		border-color: rgba(61, 255, 192, 0.36);
		background: rgba(61, 255, 192, 0.05);
		transform: translateY(-1px);
	}
	.wallet:disabled {
		opacity: 0.55;
		cursor: wait;
	}
	.wallet.missing {
		opacity: 0.7;
	}
	.wallet img {
		width: 30px;
		height: 30px;
		border-radius: 8px;
		object-fit: contain;
	}
	.info {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
		flex: 1;
		text-align: left;
	}
	.name {
		font-family: var(--font-display);
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
	}
	.state {
		font-size: 8px;
		letter-spacing: 0.2em;
		color: var(--muted);
	}
	.cta {
		font-size: 8px;
		font-weight: 700;
		letter-spacing: 0.18em;
		color: var(--neon);
	}
	.missing .cta {
		color: var(--ice);
	}
	.loading {
		padding: 26px 10px;
		text-align: center;
		font-size: 9px;
		letter-spacing: 0.2em;
		color: var(--muted);
	}
	.error {
		margin-top: 12px;
		padding: 9px 11px;
		border-radius: 9px;
		border: 1px solid rgba(255, 46, 136, 0.3);
		background: rgba(255, 46, 136, 0.07);
		color: #ffd4e6;
		font-size: 10px;
		line-height: 1.4;
	}
	.note {
		margin: 16px 0 0;
		text-align: center;
		font-size: 8px;
		letter-spacing: 0.16em;
		color: var(--muted);
	}
</style>
