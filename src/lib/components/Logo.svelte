<script lang="ts">
	let { compact = false }: { compact?: boolean } = $props();
</script>

<span class="inline-flex items-center gap-2.5 select-none {compact ? 'compact' : ''}">
	<span
		class="relative shrink-0 rounded-full border border-neon/45 bg-ink shadow-[0_0_14px_rgba(34,232,255,0.28),0_0_22px_rgba(255,46,136,0.18)] {compact
			? 'size-7.5'
			: 'size-8.5 max-[520px]:size-7'}"
		aria-hidden="true"
	>
		<img
			class="size-full rounded-full object-cover"
			src="/cat/cat-idle.webp"
			alt=""
			draggable="false"
		/>
		<span
			class="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_10px_rgba(0,0,0,0.6)]"
		></span>
	</span>
	{#if !compact}
		<span
			class="font-display text-[19px] leading-none font-extrabold tracking-[0.16em] text-[#f2f4ff] [text-shadow:0_0_18px_rgba(34,232,255,0.2)] max-sm:hidden"
			><span class="text-neon">ROLL</span> <b class="font-extrabold text-hot">INU</b></span
		>
	{/if}
</span>
