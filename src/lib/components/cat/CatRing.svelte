<script lang="ts">
	let {
		spinning,
		arcColor,
		ringRadius,
		ringLength,
		ringOffset
	}: {
		spinning: boolean;
		arcColor: string;
		ringRadius: number;
		ringLength: number;
		ringOffset: number;
	} = $props();
</script>

<svg
	class="timer-ring pointer-events-none absolute inset-0 -rotate-90"
	viewBox="0 0 184 184"
	aria-hidden="true"
>
	<circle class="track fill-none stroke-white/7 stroke-[2.5]" cx="92" cy="92" r={ringRadius} />
	<circle
		class="ticks fill-none stroke-white/16 stroke-2 [stroke-dasharray:1.5_7] {spinning
			? 'motion-safe:animate-orbit'
			: ''}"
		cx="92"
		cy="92"
		r={ringRadius + 6}
	/>
	{#if spinning}
		<circle
			class="progress fill-none stroke-4 [stroke-linecap:round] [transition:stroke_0.25s,stroke-dashoffset_0.12s_linear] {arcColor}"
			cx="92"
			cy="92"
			r={ringRadius}
			stroke-dasharray={ringLength}
			stroke-dashoffset={ringOffset}
		/>
	{/if}
</svg>
