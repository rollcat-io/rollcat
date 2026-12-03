<script lang="ts">
	import { onMount } from 'svelte';
	import { WINNING_SON_IMAGE, type CutsceneLayout, type CutscenePhase } from '#lib/game/cutscene';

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
	class="ws-scene pointer-events-none fixed inset-0 z-40 overflow-hidden bg-white"
	class:ws-open={open}
	aria-hidden="true"
>
	<div class="ws-paper absolute inset-0"></div>

	{#if stacked}
		<div class="absolute inset-x-0 top-0 h-[38%] overflow-hidden">
			<img
				src={WINNING_SON_IMAGE.src}
				alt=""
				class="ws-photo size-full object-contain object-top"
				draggable="false"
			/>
		</div>

		<div
			class="absolute"
			style:left={`${layout.monitor.left}px`}
			style:top={`${layout.monitor.top}px`}
			style:width={`${layout.monitor.width}px`}
			style:height={`${layout.monitor.height}px`}
		>
			<div
				class="ws-bezel absolute -inset-x-[10px] -top-[10px] -bottom-[26px] rounded-[14px]"
			></div>
			<div class="ws-crt absolute inset-0 rounded-[4px]"></div>
			<div class="absolute -bottom-[19px] left-1/2 flex -translate-x-1/2 items-center gap-2">
				<span class="h-1.5 w-8 rounded-full bg-[#2a2a2e]"></span>
				<span class="size-1.5 rounded-full bg-hot/80 shadow-[0_0_10px_var(--color-hot)]"></span>
				<span class="size-1.5 rounded-full bg-black/30"></span>
			</div>
		</div>
	{:else}
		<img
			src={WINNING_SON_IMAGE.src}
			alt=""
			class="ws-photo absolute inset-0 size-full object-contain"
			draggable="false"
		/>
	{/if}

	<div class="ws-vignette pointer-events-none absolute inset-0"></div>
	<div class="ws-grain pointer-events-none absolute inset-0"></div>
	<div class="ws-flash pointer-events-none absolute inset-0"></div>
</div>

<style>
	.ws-scene {
		opacity: 0;
		transition: opacity 1700ms ease-out;
	}

	.ws-scene.ws-open {
		opacity: 1;
		transition-duration: 800ms;
	}

	.ws-paper {
		background-image:
			radial-gradient(circle at 18% 32%, rgba(0, 0, 0, 0.045) 0 1px, transparent 1.4px),
			radial-gradient(circle at 73% 64%, rgba(0, 0, 0, 0.035) 0 1px, transparent 1.3px);
		background-size:
			7px 7px,
			11px 11px;
		opacity: 0.55;
	}

	.ws-photo {
		filter: contrast(1.04);
	}

	.ws-vignette {
		background:
			radial-gradient(ellipse at 50% 46%, transparent 44%, rgba(24, 18, 8, 0.18) 100%),
			linear-gradient(180deg, rgba(255, 255, 255, 0), transparent 70%, rgba(24, 18, 8, 0.12));
	}

	.ws-grain {
		background-image: repeating-linear-gradient(
			0deg,
			rgba(0, 0, 0, 0.025) 0 1px,
			transparent 1px 3px
		);
		mix-blend-mode: multiply;
		opacity: 0.55;
	}

	.ws-crt {
		background:
			radial-gradient(ellipse at 50% 42%, rgba(255, 255, 255, 0.16), transparent 60%),
			repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.12) 0 1px, transparent 1px 3px);
		box-shadow:
			inset 0 0 42px rgba(0, 0, 0, 0.55),
			inset 0 0 12px rgba(255, 255, 255, 0.08);
		opacity: 0.75;
		mix-blend-mode: multiply;
	}

	.ws-bezel {
		background: linear-gradient(165deg, #313136 0%, #17171a 38%, #08080a 82%);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.16),
			inset 0 -2px 0 rgba(0, 0, 0, 0.7),
			0 18px 40px rgba(0, 0, 0, 0.35),
			0 0 36px rgba(255, 46, 136, 0.12);
	}

	.ws-flash {
		background: radial-gradient(ellipse at 50% 38%, rgba(255, 255, 255, 0.7), transparent 62%);
		animation: ws-flash 900ms ease-out both;
	}

	@keyframes ws-flash {
		from {
			opacity: 0.85;
		}
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ws-scene {
			transition: none;
		}

		.ws-flash {
			animation: none;
		}
	}
</style>
