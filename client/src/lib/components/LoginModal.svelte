<script lang="ts">
	import { onMount } from 'svelte';
	import type { AuthStore, WalletInfo } from '#lib/stores/auth.svelte';
	import Modal from './Modal.svelte';

	let {
		auth,
		onAuthenticated,
		walletOnly = false
	}: {
		auth: AuthStore;
		onAuthenticated?: () => void | Promise<void>;
		walletOnly?: boolean;
	} = $props();

	const linking = $derived(auth.needsWallet);

	onMount(() => {
		void auth.initWallets();
	});

	async function connect(wallet: WalletInfo): Promise<void> {
		const ok = await auth.connectWallet(wallet);
		if (ok) await onAuthenticated?.();
	}

	async function continueAsGuest(): Promise<void> {
		const ok = await auth.continueAsGuest();
		if (ok) await onAuthenticated?.();
	}
</script>

<Modal title={linking || walletOnly ? 'CONNECT WALLET' : 'PLAY'} onclose={() => auth.closeModal()}>
	{#if linking}
		<p class="mb-3 text-center text-[9px] leading-[1.6] tracking-[0.18em] text-muted">
			KEEP YOUR CATSOL AND PLAY HISTORY
		</p>
	{:else if walletOnly}
		<p class="mb-3 text-center text-[9px] leading-[1.6] tracking-[0.18em] text-muted">
			SIGN IN WITH THE ADMIN WALLET
		</p>
	{:else}
		<label
			class="mb-2 flex items-center gap-2 rounded-lg border border-white/10 bg-white/2 px-3 py-2.5"
		>
			<span class="text-[9px] tracking-[0.18em] text-muted">INVITE</span>
			<input
				class="min-w-0 flex-1 border-0 bg-transparent text-right font-display text-[13px] tracking-[0.08em] text-[#f1f4ff] outline-none placeholder:text-muted/50"
				bind:value={auth.referralCode}
				placeholder="OPTIONAL"
				autocomplete="off"
				spellcheck="false"
				maxlength={24}
			/>
		</label>
		<button
			type="button"
			class="mb-3 w-full cursor-pointer rounded-xl border border-neon/45 bg-neon/10 px-3 py-3.5 font-display text-[11px] font-bold tracking-[0.2em] text-neon transition-[background,border-color] hover:enabled:border-neon/70 hover:enabled:bg-neon/15 disabled:cursor-wait disabled:opacity-45"
			onclick={continueAsGuest}
			disabled={auth.connecting}
		>
			{auth.connecting ? 'STARTING…' : 'CONTINUE AS GUEST'}
		</button>
		<div class="mb-3 flex items-center gap-2.5 text-[8px] tracking-[0.2em] text-muted/70">
			<span class="h-px flex-1 bg-white/8"></span>
			OR CONNECT WALLET
			<span class="h-px flex-1 bg-white/8"></span>
		</div>
	{/if}

	<div class="flex flex-col gap-2">
		{#if !auth.walletsReady}
			<div class="px-2.5 py-6.5 text-center text-[9px] tracking-[0.2em] text-muted">
				LOOKING FOR WALLETS…
			</div>
		{:else}
			{#each auth.wallets as wallet (wallet.name)}
				<button
					type="button"
					class="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/9 bg-white/2.5 px-3 py-2.5 text-[#edf0ff] no-underline transition-[border-color,background,transform] hover:-translate-y-px hover:border-neon/36 hover:bg-neon/5 disabled:pointer-events-none disabled:cursor-wait disabled:opacity-55"
					onclick={() => connect(wallet)}
					disabled={auth.connecting}
				>
					<img class="size-7.5 rounded-lg object-contain" src={wallet.icon} alt="" />
					<span class="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
						<span class="font-display text-xs font-semibold tracking-[0.06em]">{wallet.name}</span>
						<span class="text-[8px] tracking-[0.2em] text-muted">DETECTED</span>
					</span>
					<span class="text-[8px] font-bold tracking-[0.18em] text-neon"
						>{auth.connecting ? '…' : linking ? 'LINK' : 'CONNECT'}</span
					>
				</button>
			{/each}
			{#if auth.wallets.length === 0}
				<div class="px-2.5 py-6.5 text-center text-[9px] tracking-[0.2em] text-muted">
					NO SOLANA WALLET FOUND
				</div>
				<p class="px-2.5 text-center text-[8px] leading-[1.6] tracking-[0.16em] text-muted">
					INSTALL A WALLET SUCH AS PHANTOM, SOLFLARE, OR BACKPACK
				</p>
			{/if}
		{/if}
	</div>

	{#if auth.error}
		<div
			class="mt-3 rounded-[9px] border border-hot/30 bg-hot/10 px-2.75 py-2.25 text-[10px] leading-[1.4] text-[#ffd4e6]"
			role="alert"
		>
			{auth.error}
		</div>
	{/if}

	{#if !linking && !walletOnly}
		<p class="mt-4 text-center text-[8px] tracking-[0.16em] text-muted">
			GUEST PLAY RUNS ON CATSOL · LINK A WALLET TO WITHDRAW
		</p>
	{/if}
</Modal>
