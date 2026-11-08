<script lang="ts">
	import { parseTokenAmount } from '#lib/game/economics';
	import { buildDepositUri, createQrDataUrl } from './deposit-api';

	let {
		address,
		mint,
		decimals,
		amount = $bindable()
	}: { address: string; mint: string; decimals: number; amount: string } = $props();

	const parsed = $derived(parseTokenAmount(amount, decimals));
	const uri = $derived(
		address && mint && parsed && parsed > 0 ? buildDepositUri(address, mint, parsed, decimals) : ''
	);
	let qrDataUrl = $state<string | null>(null);

	$effect(() => {
		const value = uri;
		if (!value) {
			qrDataUrl = null;
			return;
		}
		let cancelled = false;
		createQrDataUrl(value)
			.then((url) => {
				if (!cancelled) qrDataUrl = url;
			})
			.catch(() => {
				if (!cancelled) qrDataUrl = null;
			});
		return () => {
			cancelled = true;
		};
	});
</script>

<div class="flex flex-col gap-2.5 max-[560px]:items-center">
	<div
		class="grid aspect-square place-items-center overflow-hidden rounded-xl border border-ice/22 bg-panel p-2 max-[560px]:w-42.5"
	>
		{#if qrDataUrl}
			<img class="size-full rounded-md" src={qrDataUrl} alt="RINU deposit QR code" />
		{:else}
			<div
				class="size-full rounded-md bg-[repeating-linear-gradient(45deg,rgba(34,232,255,0.06)_0_8px,transparent_8px_16px)]"
			></div>
		{/if}
	</div>
	<label
		class="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/2 px-2.5 py-1.75 text-[8px] tracking-[0.18em] text-muted max-[560px]:w-42.5"
	>
		<span>AMOUNT</span>
		<input
			class="min-w-0 flex-1 border-0 bg-transparent text-right font-display text-sm text-[#f1f4ff] outline-none"
			bind:value={amount}
			inputmode="decimal"
			autocomplete="off"
		/>
		<span class="text-[8px] text-muted">RINU</span>
	</label>
	{#if uri}
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a class="p-1.25 text-center text-[8px] tracking-[0.18em] text-ice no-underline" href={uri}
			>OPEN IN WALLET</a
		>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
</div>
