<script lang="ts">
	import { shortWallet } from '#lib/game/economics';

	let {
		address,
		copied,
		oncopy
	}: {
		address: string;
		copied: boolean;
		oncopy: () => void;
	} = $props();
</script>

<div class="flex min-w-0 flex-col gap-3">
	<div class="text-[9.5px] tracking-[0.22em] text-muted">TREASURY ADDRESS (SOL)</div>
	<button
		type="button"
		class="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-white/9 bg-white/2.5 px-3 py-3 text-left font-mono text-[12px] text-[#dfe4ff]"
		onclick={oncopy}
		title="Copy address"
		aria-label={`Copy treasury address ${address}`}
	>
		<span class="min-w-0 flex-1 truncate">{shortWallet(address, 8, 8)}</span>
		<span class="flex-none text-[9px] tracking-[0.14em] text-neon">
			{copied ? 'COPIED' : 'COPY'}
		</span>
	</button>
</div>
