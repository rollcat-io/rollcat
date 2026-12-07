<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import type { PublicConfig } from '#lib/game/types';
	import SolanaMark from '../SolanaMark.svelte';
	import { explorerUrl } from './withdraw-api';

	let {
		signature,
		confirmed,
		amount,
		fee,
		decimals,
		network
	}: {
		signature: string;
		confirmed: boolean;
		amount: number;
		fee: number;
		decimals: number;
		network: PublicConfig['network'];
	} = $props();
</script>

<div class="rounded-xl border border-neon/28 bg-neon/5 px-4 py-5.5 text-center" role="status">
	<div
		class="font-display text-[22px] font-extrabold tracking-[0.2em] text-neon [text-shadow:0_0_24px_rgba(61,255,192,0.4)]"
	>
		{confirmed ? 'SENT' : 'PENDING'}
	</div>
	<div class="mt-1.5 font-display text-base text-[#edfff8]">
		{formatTokenAmount(amount, decimals)}
		<SolanaMark size={15} />
	</div>
	{#if fee > 0}
		<div class="mt-1 text-[8px] tracking-[0.14em] text-muted">
			FEE {formatTokenAmount(fee, decimals, decimals)}
			<SolanaMark size={10} />
		</div>
	{/if}
	<div class="mt-2.5 text-[9px] text-muted">
		{confirmed
			? 'Confirmed on-chain.'
			: 'Broadcast. The server keeps retrying until it confirms or expires.'}
	</div>
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		class="mt-3.5 inline-block text-[8px] tracking-[0.18em] text-ice no-underline"
		href={explorerUrl(network, signature)}
		target="_blank"
		rel="noreferrer"
	>
		VIEW ON EXPLORER
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</div>
