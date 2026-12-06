<script lang="ts">
	import { shortWallet } from '#lib/game/economics';
	import Logo from '../Logo.svelte';
	import { GHOST } from './admin-styles';

	let {
		network,
		wallet,
		onrefresh,
		onlogout,
		loggingOut = false
	}: {
		network: string;
		wallet: string | null;
		onrefresh: () => void;
		onlogout: () => void;
		loggingOut?: boolean;
	} = $props();
</script>

<header
	class="sticky top-0 z-10 flex items-center gap-3 border-b border-white/6 bg-ink/90 px-5 pt-[calc(14px+env(safe-area-inset-top,0px))] pb-3.5 backdrop-blur-md max-sm:gap-2 max-sm:px-3 max-sm:pt-[calc(10px+env(safe-area-inset-top,0px))] max-sm:pb-2.5"
>
	<div aria-hidden="true"><Logo /></div>
	<span
		class="rounded-full border border-ice/28 px-2.5 py-1 text-[11px] font-bold tracking-[0.16em] text-ice"
		>ADMIN</span
	>
	<div class="flex-1"></div>
	<span class="text-[12px] tracking-[0.08em] text-muted-strong max-sm:hidden"
		>{network.toUpperCase()}</span
	>
	{#if wallet}
		<span class="text-[12px] tracking-[0.08em] text-muted-strong max-sm:hidden"
			>{shortWallet(wallet, 4, 4)}</span
		>
	{/if}
	<button type="button" class={GHOST} onclick={onrefresh}>REFRESH</button>
	{#if wallet}
		<button
			type="button"
			class="{GHOST} disabled:cursor-wait disabled:opacity-55"
			onclick={onlogout}
			disabled={loggingOut}
		>
			{loggingOut ? 'LOGGING OUT…' : 'LOG OUT'}
		</button>
	{/if}
</header>
