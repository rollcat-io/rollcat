<script lang="ts">
	import type { ReactorTone } from './reactions';
	import { frameClass, haloClass } from './reactor-styles';

	let {
		face,
		tone,
		motion,
		orbiting
	}: { face: string; tone: ReactorTone; motion: string; orbiting: boolean } = $props();
</script>

<div class="relative grid size-full place-items-center lg:mt-3 2xl:mt-3.5">
	<div class="absolute inset-[-10%] rounded-full blur-lg {haloClass(tone)}"></div>
	<svg
		class="absolute inset-[-4%] size-[108%] {orbiting ? 'motion-safe:animate-orbit' : ''}"
		viewBox="0 0 100 100"
		aria-hidden="true"
	>
		<circle
			cx="50"
			cy="50"
			r="48"
			fill="none"
			stroke="rgba(255,255,255,0.22)"
			stroke-width="0.7"
			stroke-dasharray="1 5"
		/>
	</svg>
	{#key face}
		<div class="w-full motion-safe:animate-reaction-pop">
			<div
				class="relative aspect-square w-full -rotate-2 rounded-full bg-[#07040f] p-1 lg:p-1.25 {frameClass(
					tone
				)} {motion}"
			>
				<img
					class="block size-full rounded-full object-cover"
					src={face}
					alt=""
					draggable="false"
					decoding="async"
				/>
			</div>
		</div>
	{/key}
</div>
