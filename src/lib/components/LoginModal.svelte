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
	<div class="flex flex-col gap-2">
		{#if !auth.adaptersReady}
			<div class="px-2.5 py-[26px] text-center text-[9px] tracking-[0.2em] text-muted">
				LOOKING FOR WALLETS…
			</div>
		{:else}
			{#each auth.available as wallet (wallet.name)}
				{#if wallet.readyState === 'NotDetected'}
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						class="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/[0.09] bg-white/[0.025] px-3 py-2.5 text-[#edf0ff] no-underline opacity-70 transition-[border-color,background,transform] hover:-translate-y-px hover:border-neon/[0.36] hover:bg-neon/5"
						href={wallet.url}
						target="_blank"
						rel="noreferrer"
					>
						<img class="size-[30px] rounded-lg object-contain" src={wallet.icon} alt="" />
						<span class="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
							<span class="font-display text-xs font-semibold tracking-[0.06em]">{wallet.name}</span
							>
							<span class="text-[8px] tracking-[0.2em] text-muted"
								>{statusLabel(wallet.readyState)}</span
							>
						</span>
						<span class="text-[8px] font-bold tracking-[0.18em] text-ice">GET</span>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{:else}
					<button
						type="button"
						class="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/[0.09] bg-white/[0.025] px-3 py-2.5 text-[#edf0ff] no-underline transition-[border-color,background,transform] hover:-translate-y-px hover:border-neon/[0.36] hover:bg-neon/5 disabled:pointer-events-none disabled:cursor-wait disabled:opacity-55"
						onclick={() => connect(wallet.name)}
						disabled={auth.connecting}
					>
						<img class="size-[30px] rounded-lg object-contain" src={wallet.icon} alt="" />
						<span class="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
							<span class="font-display text-xs font-semibold tracking-[0.06em]">{wallet.name}</span
							>
							<span class="text-[8px] tracking-[0.2em] text-muted"
								>{statusLabel(wallet.readyState)}</span
							>
						</span>
						<span class="text-[8px] font-bold tracking-[0.18em] text-neon"
							>{auth.connecting ? '…' : 'CONNECT'}</span
						>
					</button>
				{/if}
			{/each}
			{#if auth.available.length === 0}
				<div class="px-2.5 py-[26px] text-center text-[9px] tracking-[0.2em] text-muted">
					NO SOLANA WALLET FOUND
				</div>
			{/if}
		{/if}
	</div>

	{#if auth.error}
		<div
			class="mt-3 rounded-[9px] border border-hot/30 bg-hot/10 px-[11px] py-[9px] text-[10px] leading-[1.4] text-[#ffd4e6]"
			role="alert"
		>
			{auth.error}
		</div>
	{/if}

	<p class="mt-4 text-center text-[8px] tracking-[0.16em] text-muted">
		Sign a message to log in. No transaction, no fees.
	</p>
</Modal>
