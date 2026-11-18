<script lang="ts">
	import solanaIcon from '#lib/assets/solana-icon.svg';

	let { size = 12, label = 'SOL' }: { size?: number; label?: string } = $props();
</script>

<img
	src={solanaIcon}
	alt={label}
	width={size}
	height={size}
	class="inline-block shrink-0 align-[-0.12em]"
	draggable="false"
/>
