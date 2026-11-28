<script lang="ts">
	import { resolve } from '$app/paths';
	import { shortWallet } from '#lib/game/economics';
	import ConfigWarnings from './ConfigWarnings.svelte';
	import { GATE, GATE_COPY, GATE_TITLE, GHOST_PRIMARY, PRIMARY } from './admin-styles';

	let {
		signedIn,
		wallet,
		adminWalletConfigured,
		warnings,
		onconnect,
		onswitch
	}: {
		signedIn: boolean;
		wallet: string | null;
		adminWalletConfigured: boolean;
		warnings: string[];
		onconnect: () => void;
		onswitch: () => void;
	} = $props();
</script>

{#if !signedIn}
	<section class={GATE}>
		<div class="mb-3 text-[11px] font-semibold tracking-[0.24em] text-hot">GATED</div>
		<h1 class={GATE_TITLE}>ADMIN CONSOLE</h1>
		<p class={GATE_COPY}>Connect the admin wallet and sign a message to continue.</p>
		<button type="button" class={PRIMARY} onclick={onconnect}>CONNECT WALLET</button>
		{#if warnings.length}
			<ConfigWarnings {warnings} variant="list" />
		{/if}
	</section>
{:else}
	<section class={GATE}>
		<div class="mb-3 text-[11px] font-semibold tracking-[0.24em] text-hot">DENIED</div>
		<h1 class={GATE_TITLE}>WALLET NOT AUTHORIZED</h1>
		<p class={GATE_COPY}>
			{shortWallet(wallet ?? '', 6, 6)} is not the configured admin wallet.
			{#if !adminWalletConfigured}
				Set <code class="text-ice">ADMIN_WALLET</code> on the server first.
			{/if}
		</p>
		<div class="flex justify-center gap-3">
			<button type="button" class={PRIMARY} onclick={onswitch}>SWITCH WALLET</button>
			<a class={GHOST_PRIMARY} href={resolve('/')}>BACK TO GAME</a>
		</div>
	</section>
{/if}
