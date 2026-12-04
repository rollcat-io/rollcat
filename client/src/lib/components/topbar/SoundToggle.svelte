<script lang="ts">
	import { useGameContext } from '#lib/game/context';

	const { sound } = useGameContext();
</script>

<button
	type="button"
	class="grid size-9.5 cursor-pointer place-items-center rounded-full border border-white/10 bg-panel/50 text-muted-strong transition-colors hover:border-neon/35 hover:text-neon max-sm:size-7.5 [&_svg]:size-4.5 max-sm:[&_svg]:size-3.5"
	onclick={() => sound.toggle()}
	aria-label={sound.enabled ? 'Mute sound' : 'Enable sound'}
	title={sound.enabled ? 'Mute sound' : 'Enable sound'}
>
	{#if sound.enabled}
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
			<path
				d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
		</svg>
	{:else}
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
			<path
				d="m17 9 4 6m0-6-4 6"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
		</svg>
	{/if}
</button>
