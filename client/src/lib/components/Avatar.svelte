<script lang="ts">
	import { avatarDataUri } from '#lib/game/avatar';

	let {
		seed,
		avatar = null,
		size = 22,
		class: className = ''
	}: {
		seed: string;
		avatar?: string | null;
		size?: number;
		class?: string;
	} = $props();

	const source = $derived(avatar ?? avatarDataUri(seed, size));
</script>

<img
	src={source}
	alt=""
	width={size}
	height={size}
	class="block max-w-none shrink-0 rounded-full {className}"
	style:width={`${size}px`}
	style:height={`${size}px`}
	draggable="false"
/>
