<script lang="ts">
	let { warnings, variant = 'banner' }: { warnings: string[]; variant?: 'banner' | 'list' } =
		$props();

	const base =
		'rounded-[10px] border border-warn/20 bg-warn/4 text-[9px] leading-[1.7] text-[#e7c79c]';
</script>

{#if variant === 'list'}
	<ul class="m-0 mt-5.5 list-none p-3.5 text-left {base}">
		{#each warnings as warning (warning)}
			<li>{warning}</li>
		{/each}
	</ul>
{:else}
	<div class="mt-3.5 px-3.25 py-2.5 {base}">
		{#each warnings as warning (warning)}
			<div>{warning}</div>
		{/each}
	</div>
{/if}
