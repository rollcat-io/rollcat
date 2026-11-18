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
