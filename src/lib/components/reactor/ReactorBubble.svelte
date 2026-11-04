<script lang="ts">
	import type { ReactorTone } from './reactions';
	import { bubbleToneClass, tailStrokeClass } from './reactor-styles';

	let { bubble, tone }: { bubble: string; tone: ReactorTone } = $props();
</script>

<div
	class="bubble relative rounded-[10px] border bg-[#080514]/88 px-2.5 py-1.5 text-center font-display text-[10px] font-black tracking-[0.16em] whitespace-nowrap backdrop-blur-[6px] motion-safe:animate-bubble-in lg:rounded-xl lg:px-2.5 lg:py-1.5 lg:text-[13px] xl:text-[14.5px] 2xl:px-3 2xl:py-1.5 2xl:text-[16px] {bubbleToneClass(
		tone
	)}"
>
	{bubble}
	<span
		class="absolute top-full left-1/2 size-2 -translate-x-1/2 -translate-y-1 rotate-45 border-r border-b bg-[#080514] lg:hidden {bubbleToneClass(
			tone
		)}"
	></span>
	<svg
		class="absolute top-full left-1/2 hidden h-4.5 w-3.5 -translate-x-1/2 overflow-visible lg:block 2xl:h-5 2xl:w-4"
		viewBox="0 0 14 18"
		preserveAspectRatio="none"
		fill="none"
		aria-hidden="true"
	>
		<path
			d="M0 0 L7 18 L14 0"
			class="fill-[#080514] {tailStrokeClass(tone)}"
			stroke-width="1"
			stroke-linejoin="round"
			vector-effect="non-scaling-stroke"
		/>
	</svg>
</div>
