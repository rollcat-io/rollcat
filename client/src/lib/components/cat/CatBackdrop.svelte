<script lang="ts">
	let {
		spinning,
		tied,
		losing,
		intent
	}: {
		spinning: boolean;
		tied: boolean;
		losing: boolean;
		intent: 'up' | 'down' | null;
	} = $props();
</script>

<!-- Ambient halo -->
<div
	class="pointer-events-none absolute -inset-5.5 rounded-full blur-xl transition-[background,opacity] duration-300 {spinning
		? tied
			? 'bg-[radial-gradient(circle,rgba(255,216,77,0.2),transparent_66%)]'
			: losing
				? 'bg-[radial-gradient(circle,rgba(255,46,136,0.22),transparent_66%)]'
				: 'bg-[radial-gradient(circle,rgba(61,255,192,0.2),transparent_66%)]'
		: intent === 'up'
			? 'bg-[radial-gradient(circle,rgba(61,255,192,0.26),transparent_66%)]'
			: intent === 'down'
				? 'bg-[radial-gradient(circle,rgba(255,46,136,0.26),transparent_66%)]'
				: 'bg-[radial-gradient(circle,rgba(34,232,255,0.12),transparent_68%)]'}"
></div>

<!-- Direction arrows -->
<span
	class="pointer-events-none absolute top-0 left-1/2 z-20 grid size-5.5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#07050f] font-display text-[12px] leading-none transition-all duration-200 {intent ===
	'up'
		? 'scale-110 bg-[#07110d] text-neon [text-shadow:0_0_12px_rgba(61,255,192,0.8)]'
		: spinning
			? 'opacity-0'
			: 'text-neon/55'}"
	aria-hidden="true"
>
	↑
</span>
<span
	class="pointer-events-none absolute bottom-0 left-1/2 z-20 grid size-5.5 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full bg-[#07050f] font-display text-[12px] leading-none transition-all duration-200 {intent ===
	'down'
		? 'scale-110 bg-[#12070f] text-hot [text-shadow:0_0_12px_rgba(255,46,136,0.8)]'
		: spinning
			? 'opacity-0'
			: 'text-hot/55'}"
	aria-hidden="true"
>
	↓
</span>
