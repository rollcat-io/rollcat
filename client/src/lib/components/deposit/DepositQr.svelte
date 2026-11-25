<script lang="ts">
	import { parseTokenAmount } from '#lib/game/economics';
	import { buildDepositUri, createQrDataUrl } from './deposit-api';

	let { address, decimals, amount }: { address: string; decimals: number; amount: string } =
		$props();

	const parsed = $derived(parseTokenAmount(amount, decimals));
	const uri = $derived(
		address
			? parsed && parsed > 0
				? buildDepositUri(address, parsed, decimals)
				: `solana:${address}`
			: ''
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
		class="grid aspect-square place-items-center overflow-hidden rounded-xl border border-ice/22 bg-panel p-2.5 max-[560px]:w-52"
	>
		{#if qrDataUrl}
			<img class="size-full rounded-md" src={qrDataUrl} alt="SOL deposit QR code" />
		{:else}
			<div
				class="size-full rounded-md bg-[repeating-linear-gradient(45deg,rgba(34,232,255,0.06)_0_8px,transparent_8px_16px)]"
			></div>
		{/if}
	</div>
</div>
