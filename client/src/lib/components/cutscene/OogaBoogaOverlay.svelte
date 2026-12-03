<script lang="ts">
	import { onMount } from 'svelte';
	import type { CutsceneLayout, CutscenePhase } from '#lib/game/cutscene';

	let {
		layout,
		phase,
		onDismiss
	}: { layout: CutsceneLayout; phase: CutscenePhase; onDismiss: () => void } = $props();

	let entered = $state(false);
	onMount(() => {
		const frame = requestAnimationFrame(() => {
			entered = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	const open = $derived(entered && phase !== 'closing');
	const monitor = $derived(layout.monitor);
	const stacked = $derived(layout.mode === 'stacked');

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onDismiss();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div
	class="ooga-hud ooga-booga-hud pointer-events-none fixed inset-0 z-60 select-none"
	class:ooga-hud-open={open}
>
	<button
		type="button"
		class="pointer-events-auto absolute inset-0 size-full cursor-pointer border-0 bg-transparent"
		aria-label="Dismiss the cutscene"
		onclick={onDismiss}
	></button>

	<div class="ooga-card absolute inset-0 grid place-items-center">
		<span class="ooga-card-word font-display">202000 BC</span>
	</div>

	<div
		class="ooga-hud-top absolute top-[calc(16px+env(safe-area-inset-top,0px))] left-[calc(16px+env(safe-area-inset-left,0px))] flex items-center gap-3"
	>
		<div
			class="grid size-10 place-items-center rounded-[10px] border border-[#f5d9a0]/40 bg-[#2a1608]/60 text-[#ffe7b0] shadow-[0_0_26px_rgba(255,196,92,0.2)] backdrop-blur-[2px]"
		>
			<svg
				viewBox="0 0 24 24"
				class="size-5"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M14.5 3.5 20 9" />
				<path d="m17.5 6.5-8.2 8.2" />
				<path
					d="M8.7 14.3c-2.4-1-5 .2-5.9 2.6-.8 2.2.5 4.6 2.8 5.2 2.3.6 4.6-.8 5.1-3.1.3-1.3-.1-2.6-.9-3.6"
				/>
				<path d="m4.6 18.4 3.4-3.4" />
			</svg>
		</div>
		<div class="leading-tight">
			<div
				class="font-display text-[10px] font-bold tracking-[0.28em] text-[#ffefcd] [text-shadow:0_1px_8px_rgba(0,0,0,0.65)]"
			>
				ROLLCAT TRIBE
			</div>
			<div
				class="mt-1 text-[8px] tracking-[0.26em] text-[#d9bd8d]/80 [text-shadow:0_1px_6px_rgba(0,0,0,0.7)]"
			>
				202000 BC · DREAM VISION
			</div>
		</div>
		<span
			class="ml-1 inline-flex items-center gap-1.5 rounded-full border border-[#8ee85a]/45 bg-[#12240a]/70 px-2 py-1 font-display text-[8px] font-bold tracking-[0.22em] text-[#b6f883]"
		>
			<span class="size-1.5 animate-pulse rounded-full bg-[#8ee85a] shadow-[0_0_8px_#8ee85a]"
			></span>
			DREAMING
		</span>
	</div>

	{#if !stacked}
		<div
			class="ooga-vision-tag pointer-events-none absolute right-[calc(16px+env(safe-area-inset-right,0px))] flex items-center gap-2 rounded-[4px] border border-[#ffedc2]/30 bg-[#241307]/55 px-2.5 py-1.5 font-display text-[8px] font-bold tracking-[0.24em] text-[#ffe9ba]/85 backdrop-blur-[1px]"
			style:top={`${Math.max(monitor.top + monitor.height + 18, 18)}px`}
		>
			<span class="size-1.5 rounded-full bg-[#8ee85a] shadow-[0_0_8px_#8ee85a]"></span>
			MOON VISION
		</div>
	{/if}

	<div
		class="ooga-hud-caption absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(22,10,3,0.98),rgba(22,10,3,0.78)_56%,transparent)] px-[clamp(16px,4vw,56px)] pt-24 pb-[calc(18px+env(safe-area-inset-bottom,0px))]"
		aria-live="polite"
	>
		<div class="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-x-8 gap-y-3">
			<div>
				<div class="flex items-center gap-3">
					<span class="h-0.5 w-7 bg-[#8ee85a] shadow-[0_0_10px_#8ee85a]"></span>
					<span class="font-display text-[9px] font-bold tracking-[0.34em] text-[#d8c19a]"
						>CAVE VISION</span
					>
				</div>
				<div class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
					<span
						class="ooga-title font-display text-[clamp(30px,5.2vw,62px)] leading-[0.95] font-black tracking-[0.05em] text-[#fff3d8]"
						>OOGA BOOGA</span
					>
					<span
						class="rounded-[3px] border border-[#8ee85a]/50 bg-[#8ee85a]/10 px-2 py-1 font-display text-[clamp(10px,1.4vw,15px)] font-bold tracking-[0.2em] text-[#b6f883]"
						>ME NO WIN</span
					>
				</div>
				<div
					class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] tracking-[0.22em] text-[#c5ab80] sm:text-[10px]"
				>
					<span>TRIBE: ROLLCAT</span>
					<span class="text-[#8ee85a]/40">/</span>
					<span>CRAVING: GRAPES</span>
					<span class="text-[#8ee85a]/40">/</span>
					<span>PROGNOSIS: UNGA BUNGA</span>
				</div>
			</div>
			<div
				class="ooga-hint flex items-center gap-2 pb-1 font-display text-[9px] font-bold tracking-[0.26em] text-[#ffe9c4]/60"
			>
				<span class="inline-block size-1.5 rounded-full bg-[#8ee85a] shadow-[0_0_8px_#8ee85a]"
				></span>
				TAP TO WAKE UP
			</div>
		</div>

		<div class="ooga-vision-bar mx-auto mt-4 max-w-[1180px]">
			<span></span>
		</div>
	</div>
</div>

<style>
	.ooga-hud {
		opacity: 0;
		transition: opacity 1500ms ease-out;
	}

	.ooga-hud.ooga-hud-open {
		opacity: 1;
		transition-duration: 600ms;
	}

	.ooga-card {
		background: #000;
		animation: ooga-card 1700ms ease-in-out both;
	}

	.ooga-card-word {
		font-size: clamp(38px, 7.4vw, 104px);
		font-weight: 700;
		letter-spacing: 0.12em;
		color: #f6f6f3;
		text-shadow: 0 0 32px rgba(255, 255, 255, 0.16);
		animation: ooga-card-word 1700ms ease-in-out both;
	}

	.ooga-hud-top {
		animation: ooga-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 1560ms both;
	}

	.ooga-hud-caption {
		animation: ooga-caption-in 1000ms cubic-bezier(0.16, 0.9, 0.3, 1) 1760ms both;
	}

	.ooga-vision-tag {
		animation: ooga-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 1920ms both;
	}

	.ooga-title {
		text-shadow:
			0 0 34px rgba(255, 196, 92, 0.35),
			0 2px 0 rgba(0, 0, 0, 0.65);
	}

	.ooga-hint {
		animation: ooga-hint-pulse 2.4s ease-in-out infinite;
	}

	.ooga-vision-bar {
		position: relative;
		height: 2px;
		overflow: hidden;
		border-radius: 999px;
		background: rgba(255, 233, 193, 0.16);
	}

	.ooga-vision-bar span {
		position: absolute;
		inset: 0;
		transform-origin: 0 50%;
		background: linear-gradient(90deg, #8ee85a, #ffd98e);
		box-shadow: 0 0 12px rgba(255, 211, 130, 0.65);
		animation: ooga-vision-bar 10s linear 300ms both;
	}

	@keyframes ooga-card {
		0%,
		46% {
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			visibility: hidden;
		}
	}

	@keyframes ooga-card-word {
		0% {
			opacity: 0;
			letter-spacing: 0.3em;
			filter: blur(6px);
		}
		16% {
			opacity: 1;
			letter-spacing: 0.12em;
			filter: blur(0);
		}
		72% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			filter: blur(3px);
		}
	}

	@keyframes ooga-top-in {
		from {
			opacity: 0;
			transform: translateY(-14px);
			filter: blur(4px);
		}
	}

	@keyframes ooga-caption-in {
		from {
			opacity: 0;
			transform: translateY(18px);
			filter: blur(5px);
		}
	}

	@keyframes ooga-hint-pulse {
		0%,
		100% {
			opacity: 0.4;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes ooga-vision-bar {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ooga-hud {
			transition: none;
		}

		.ooga-card,
		.ooga-card-word,
		.ooga-hud-top,
		.ooga-hud-caption,
		.ooga-vision-tag,
		.ooga-hint,
		.ooga-vision-bar span {
			animation: none;
		}

		.ooga-card {
			display: none;
		}
	}
</style>
