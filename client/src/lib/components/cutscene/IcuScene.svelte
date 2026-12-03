<script lang="ts">
	import { onMount } from 'svelte';
	import type { CutsceneLayout, CutscenePhase } from '#lib/game/cutscene';

	let { layout, phase }: { layout: CutsceneLayout; phase: CutscenePhase } = $props();

	let entered = $state(false);
	onMount(() => {
		const frame = requestAnimationFrame(() => {
			entered = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	const open = $derived(entered && phase !== 'closing');
	const stacked = $derived(layout.mode === 'stacked');
</script>

<div
	class="icu-scene pointer-events-none fixed inset-0 z-40 overflow-hidden bg-ink"
	class:icu-open={open}
	aria-hidden="true"
>
	{#if stacked}
		<div class="absolute inset-0">
			<img
				src="/scene/icu.webp"
				alt=""
				class="size-full scale-110 object-cover opacity-40 blur-2xl"
				draggable="false"
			/>
			<div
				class="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_28%,rgba(34,232,255,0.08),transparent_58%),linear-gradient(180deg,rgba(5,3,12,0.3),rgba(5,3,12,0.92))]"
			></div>
		</div>

		<div class="absolute inset-x-0 top-0 h-[46%] overflow-hidden">
			<img
				src="/scene/icu.webp"
				alt=""
				class="icu-photo size-full object-cover"
				style="object-position: 18% 30%"
				draggable="false"
			/>
			<div
				class="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,3,12,0.3),transparent_32%,rgba(5,3,12,0.5)_76%,var(--color-ink)_100%)]"
			></div>
			<div
				class="absolute inset-0 bg-[radial-gradient(ellipse_at_32%_30%,transparent_26%,rgba(2,1,6,0.46)_100%)]"
			></div>
		</div>

		<div
			class="absolute"
			style:left={`${layout.monitor.left}px`}
			style:top={`${layout.monitor.top}px`}
			style:width={`${layout.monitor.width}px`}
			style:height={`${layout.monitor.height}px`}
		>
			<div
				class="icu-bezel absolute -inset-x-[10px] -top-[10px] -bottom-[30px] rounded-[16px]"
			></div>
			<div class="icu-crt absolute inset-0 rounded-[4px]"></div>
			<div class="absolute -bottom-[21px] left-1/2 flex -translate-x-1/2 items-center gap-2">
				<span
					class="h-2 w-9 rounded-full bg-[#123a47] shadow-[inset_0_1px_0_rgba(190,245,255,0.22)]"
				></span>
				<span class="size-2 rounded-full bg-ice/75 shadow-[0_0_10px_var(--color-ice)]"></span>
				<span class="size-2 rounded-full bg-flat/45"></span>
				<span class="size-2 rounded-full bg-hot/40"></span>
			</div>
			<span
				class="absolute -right-[5px] bottom-[7px] size-4 rounded-full bg-[radial-gradient(circle_at_35%_30%,#67d8ff,#0a3143_62%,#02090d)] shadow-[0_0_12px_rgba(34,232,255,0.35)]"
			></span>
		</div>
	{:else}
		<img
			src="/scene/icu.webp"
			alt=""
			class="icu-photo absolute inset-0 size-full object-cover"
			style:object-position={`${layout.focus.x}% ${layout.focus.y}%`}
			draggable="false"
		/>
		<div
			class="absolute inset-0 bg-[linear-gradient(90deg,rgba(2,1,6,0.32),transparent_34%,transparent_72%,rgba(2,1,6,0.46)),linear-gradient(180deg,rgba(2,1,6,0.36),transparent_22%,transparent_70%,rgba(2,1,6,0.72))]"
		></div>
		<div
			class="icu-crt absolute"
			style:left={`${layout.monitor.left}px`}
			style:top={`${layout.monitor.top}px`}
			style:width={`${layout.monitor.width}px`}
			style:height={`${layout.monitor.height}px`}
		></div>
	{/if}

	<div
		class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_44%,transparent_34%,rgba(2,1,6,0.42)_82%,rgba(2,1,6,0.82)_100%)]"
	></div>
	<div class="icu-ambient pointer-events-none absolute inset-0"></div>
	<div
		class="pointer-events-none absolute inset-0 opacity-[0.045] mix-blend-overlay scanlines motion-reduce:hidden"
	></div>
	<div class="icu-flash pointer-events-none absolute inset-0"></div>
</div>

<style>
	.icu-scene {
		opacity: 0;
		transition: opacity 1700ms ease-out;
	}

	.icu-scene.icu-open {
		opacity: 1;
		transition-duration: 900ms;
	}

	.icu-photo {
		filter: saturate(0.92) contrast(1.04) brightness(0.92);
	}

	.icu-crt {
		border-radius: 2px;
		background:
			radial-gradient(ellipse at 50% 42%, rgba(34, 232, 255, 0.14), transparent 62%),
			repeating-linear-gradient(0deg, rgba(180, 255, 255, 0.05) 0 1px, transparent 1px 3px), #020a0e;
		box-shadow:
			inset 0 0 40px rgba(34, 232, 255, 0.12),
			0 0 22px rgba(34, 232, 255, 0.16);
	}

	.icu-bezel {
		background: linear-gradient(165deg, #173a49 0%, #0a1c26 34%, #050e13 78%);
		box-shadow:
			inset 0 1px 0 rgba(160, 230, 255, 0.28),
			inset 0 -2px 0 rgba(0, 0, 0, 0.65),
			0 18px 40px rgba(0, 0, 0, 0.65),
			0 0 40px rgba(34, 232, 255, 0.08);
	}

	.icu-ambient {
		background:
			radial-gradient(ellipse at 72% 31%, rgba(255, 46, 136, 0.12), transparent 35%),
			radial-gradient(ellipse at 30% 70%, rgba(34, 232, 255, 0.05), transparent 45%);
		animation: icu-breathe 3.6s ease-in-out infinite;
	}

	.icu-flash {
		background: radial-gradient(ellipse at 72% 31%, rgba(255, 255, 255, 0.32), transparent 56%);
		animation: icu-flash 1200ms ease-out both;
	}

	@keyframes icu-breathe {
		0%,
		100% {
			opacity: 0.65;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes icu-flash {
		from {
			opacity: 0.8;
		}
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.icu-scene {
			transition: none;
		}

		.icu-ambient,
		.icu-flash {
			animation: none;
		}
	}
</style>
