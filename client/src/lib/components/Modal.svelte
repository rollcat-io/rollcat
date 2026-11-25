<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';

	let {
		title,
		label,
		onclose,
		children,
		wide = false
	}: {
		title?: string;
		label?: string;
		onclose: () => void;
		children: Snippet;
		wide?: boolean;
	} = $props();

	let panel = $state<HTMLDivElement | null>(null);

	onMount(() => {
		panel?.focus();
	});

	function onkeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onclose();
	}
</script>

<svelte:window {onkeydown} />

<div class="fixed inset-0 z-100 grid place-items-center p-4">
	<button
		type="button"
		class="absolute inset-0 size-full cursor-default border-0 bg-[#020106]/78 backdrop-blur-sm"
		aria-label="Close dialog"
		onclick={onclose}
	></button>
	<div
		class="relative max-h-[min(86dvh,760px)] w-[min(420px,100%)] animate-panel-in overflow-y-auto rounded-[18px] border border-violet/28 bg-ink-soft bg-[linear-gradient(150deg,rgba(164,92,255,0.08),transparent_45%)] p-5 shadow-[0_30px_100px_rgba(0,0,0,0.8),0_0_60px_rgba(164,92,255,0.12),inset_0_0_50px_rgba(34,232,255,0.03)] outline-none max-sm:p-4 {wide
			? 'w-[min(640px,100%)]'
			: ''}"
		role="dialog"
		aria-modal="true"
		aria-label={label ?? title ?? 'Dialog'}
		tabindex="-1"
		bind:this={panel}
	>
		{#if title}
			<div class="mb-4 flex items-center justify-between gap-3">
				<h2 class="m-0 font-display text-[15px] font-bold tracking-[0.24em] text-[#f0f3ff]">
					{title}
				</h2>
				<button
					type="button"
					class="grid size-7.5 cursor-pointer place-items-center rounded-full border border-white/10 bg-transparent text-lg leading-none text-muted hover:border-white/25 hover:text-white"
					aria-label="Close"
					onclick={onclose}>×</button
				>
			</div>
		{:else}
			<button
				type="button"
				class="absolute top-4 right-4 grid size-7.5 cursor-pointer place-items-center rounded-full border border-white/10 bg-transparent text-lg leading-none text-muted hover:border-white/25 hover:text-white"
				aria-label="Close"
				onclick={onclose}>×</button
			>
		{/if}
		{@render children()}
	</div>
</div>
