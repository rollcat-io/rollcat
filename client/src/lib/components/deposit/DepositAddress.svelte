<script lang="ts">
	let {
		address,
		copied,
		waiting,
		canSend,
		oncopy,
		onsend
	}: {
		address: string;
		copied: boolean;
		waiting: boolean;
		canSend: boolean;
		oncopy: () => void;
		onsend: () => void;
	} = $props();
</script>

<div class="flex min-w-0 flex-col gap-2.25">
	<div class="text-[8px] tracking-[0.22em] text-muted">TREASURY ADDRESS (RINU)</div>
	<button
		type="button"
		class="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-white/9 bg-white/2.5 px-2.5 py-2.25 text-left font-mono text-[10px] wrap-anywhere text-[#dfe4ff]"
		onclick={oncopy}
		title="Copy address"
	>
		<span class="flex-1">{address}</span>
		<span class="flex-none text-[8px] tracking-[0.14em] text-neon"
			>{copied ? 'COPIED' : 'COPY'}</span
		>
	</button>
	<p class="m-0 text-[9px] leading-normal text-muted">
		Scan the code or send RINU to this address from the wallet you logged in with.
	</p>

	{#if canSend}
		<button
			type="button"
			class="mt-auto cursor-pointer rounded-[9px] border border-neon/45 bg-neon/10 px-3 py-2.75 text-[9px] font-bold tracking-[0.16em] text-neon hover:enabled:bg-neon/15 disabled:cursor-wait disabled:opacity-45"
			onclick={onsend}
			disabled={waiting}
		>
			{waiting ? 'WAITING…' : 'SEND WITH WALLET'}
		</button>
	{/if}
</div>
