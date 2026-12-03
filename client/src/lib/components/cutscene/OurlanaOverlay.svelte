<script lang="ts">
	import { onMount } from 'svelte';
	import { OURLANA_EMBLEM, type CutsceneLayout, type CutscenePhase } from '#lib/game/cutscene';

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

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onDismiss();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div
	class="ourlana-hud pointer-events-none fixed inset-0 z-60 select-none"
	class:ourlana-hud-open={open}
>
	<button
		type="button"
		class="pointer-events-auto absolute inset-0 size-full cursor-pointer border-0 bg-transparent"
		aria-label="Dismiss the cutscene"
		onclick={onDismiss}
	></button>

	<div
		class="ourlana-screen-scan pointer-events-none absolute overflow-hidden"
		style:left={`${monitor.left}px`}
		style:top={`${monitor.top}px`}
		style:width={`${monitor.width}px`}
		style:height={`${monitor.height}px`}
	>
		<div class="ourlana-scan-band absolute inset-x-0 h-[18%]"></div>
	</div>

	<div
		class="ourlana-hud-top absolute top-[calc(16px+env(safe-area-inset-top,0px))] left-[calc(16px+env(safe-area-inset-left,0px))] flex items-center gap-3"
	>
		<div class="ourlana-seal">
			<img src={OURLANA_EMBLEM.src} alt="" draggable="false" />
		</div>
		<div class="leading-tight">
			<div
				class="font-display text-[9px] font-bold tracking-[0.28em] text-[#f6d889]/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.65)]"
			>
				PEOPLE'S REPUBLIC OF ROLLCAT
			</div>
			<div
				class="ourlana-title mt-1 font-display text-[clamp(22px,3.2vw,34px)] leading-none font-black tracking-[0.08em] text-[#fff0c4]"
			>
				OURLANA
			</div>
			<div class="mt-1.5 text-[8px] tracking-[0.24em] text-[#e7b98a]/80">
				CENTRAL COMMITTEE OF THE PERPETUAL CHART
			</div>
		</div>
	</div>

	<span
		class="ourlana-broadcast-tag absolute top-[calc(16px+env(safe-area-inset-top,0px))] right-[calc(16px+env(safe-area-inset-right,0px))] hidden items-center gap-1.5 rounded-full border border-[#f2c14e]/45 bg-[#300305]/70 px-2 py-1 font-display text-[8px] font-bold tracking-[0.22em] text-[#ffe3a4] backdrop-blur-[2px] sm:inline-flex"
	>
		<span class="size-1.5 animate-pulse rounded-full bg-[#ff3b30] shadow-[0_0_8px_#ff3b30]"></span>
		BROADCAST №05
	</span>

	<div
		class="ourlana-hud-caption absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(28,1,3,0.98),rgba(44,2,5,0.8)_56%,transparent)] px-[clamp(16px,4vw,56px)] pt-24 pb-[calc(18px+env(safe-area-inset-bottom,0px))]"
		aria-live="polite"
	>
		<div class="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-x-8 gap-y-3">
			<div>
				<div class="flex items-center gap-3">
					<span class="h-0.5 w-7 bg-[#f2c14e] shadow-[0_0_10px_rgba(242,193,78,0.8)]"></span>
					<span class="font-display text-[9px] font-bold tracking-[0.34em] text-[#e7b98a]"
						>DECREE 0x5EC · MARKET UPDATE</span
					>
				</div>
				<div class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
					<span
						class="ourlana-headline font-display text-[clamp(30px,5.2vw,62px)] leading-[0.95] font-black tracking-[0.04em] text-[#fff0c8]"
						>ALL LOSSES ARE COLLECTIVE</span
					>
					<span
						class="rounded-[3px] border border-[#f2c14e]/55 bg-[#f2c14e]/10 px-2 py-1 font-display text-[clamp(10px,1.4vw,15px)] font-bold tracking-[0.2em] text-[#ffd978]"
						>TOVARISHCH REKT</span
					>
				</div>
				<div
					class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] tracking-[0.22em] text-[#d3a67c] sm:text-[10px]"
				>
					<span>COMMISSAR: TOLY</span>
					<span class="text-[#f2c14e]/45">/</span>
					<span>POSITION: LIQUIDATED</span>
					<span class="text-[#f2c14e]/45">/</span>
					<span>PROGNOSIS: REDISTRIBUTED</span>
				</div>
			</div>
			<div
				class="ourlana-hint flex items-center gap-2 pb-1 font-display text-[9px] font-bold tracking-[0.26em] text-[#ffe8b7]/65"
			>
				<span
					class="inline-block size-1.5 rounded-full bg-[#f2c14e] shadow-[0_0_8px_rgba(242,193,78,0.8)]"
				></span>
				TAP TO REJOIN THE COLLECTIVE
			</div>
		</div>

		<div class="ourlana-plan-bar mx-auto mt-4 max-w-[1180px]">
			<span></span>
		</div>
	</div>
</div>

<style>
	.ourlana-hud {
		opacity: 0;
		transition: opacity 1500ms ease-out;
	}

	.ourlana-hud.ourlana-hud-open {
		opacity: 1;
		transition-duration: 650ms;
	}

	.ourlana-seal {
		display: grid;
		width: 52px;
		height: 52px;
		flex: none;
		place-items: center;
		overflow: hidden;
		border: 2px solid rgba(242, 193, 78, 0.7);
		border-radius: 999px;
		background: #390407;
		box-shadow:
			0 0 0 3px rgba(58, 4, 7, 0.55),
			0 0 26px rgba(242, 193, 78, 0.24);
		transform: rotate(-6deg);
		animation: ourlana-seal-in 900ms cubic-bezier(0.34, 1.56, 0.64, 1) 800ms both;
	}

	.ourlana-seal img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: saturate(0.9) brightness(1.06);
	}

	.ourlana-title {
		text-shadow:
			0 0 30px rgba(242, 193, 78, 0.4),
			0 2px 0 rgba(36, 1, 3, 0.8);
	}

	.ourlana-hud-top {
		animation: ourlana-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 850ms both;
	}

	.ourlana-broadcast-tag {
		animation: ourlana-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 1050ms both;
	}

	.ourlana-hud-caption {
		animation: ourlana-caption-in 1000ms cubic-bezier(0.16, 0.9, 0.3, 1) 1150ms both;
	}

	.ourlana-headline {
		text-shadow:
			0 0 34px rgba(242, 193, 78, 0.28),
			0 2px 0 rgba(30, 1, 2, 0.7);
	}

	.ourlana-hint {
		animation: ourlana-hint-pulse 2.4s ease-in-out infinite;
	}

	.ourlana-screen-scan {
		background: repeating-linear-gradient(
			0deg,
			rgba(255, 226, 160, 0.04) 0 1px,
			transparent 1px 3px
		);
		mix-blend-mode: screen;
		opacity: 0.6;
	}

	.ourlana-scan-band {
		background: linear-gradient(180deg, transparent, rgba(255, 214, 128, 0.12), transparent);
		animation: ourlana-scan 4.4s linear infinite;
	}

	.ourlana-plan-bar {
		position: relative;
		height: 2px;
		overflow: hidden;
		border-radius: 999px;
		background: rgba(255, 224, 160, 0.16);
	}

	.ourlana-plan-bar span {
		position: absolute;
		inset: 0;
		transform-origin: 0 50%;
		background: linear-gradient(90deg, #f2c14e, #ff5964);
		box-shadow: 0 0 12px rgba(242, 193, 78, 0.65);
		animation: ourlana-plan 10s linear 300ms both;
	}

	@keyframes ourlana-seal-in {
		from {
			opacity: 0;
			transform: rotate(-20deg) scale(1.5);
		}
	}

	@keyframes ourlana-top-in {
		from {
			opacity: 0;
			transform: translateY(-14px);
			filter: blur(4px);
		}
	}

	@keyframes ourlana-caption-in {
		from {
			opacity: 0;
			transform: translateY(18px);
			filter: blur(5px);
		}
	}

	@keyframes ourlana-hint-pulse {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes ourlana-scan {
		from {
			transform: translateY(-120%);
		}
		to {
			transform: translateY(620%);
		}
	}

	@keyframes ourlana-plan {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}

	@media (max-height: 520px) {
		.ourlana-hud-caption {
			padding-top: 2.5rem;
		}

		.ourlana-headline {
			font-size: clamp(24px, 6.4vh, 36px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ourlana-hud {
			transition: none;
		}

		.ourlana-seal,
		.ourlana-hud-top,
		.ourlana-broadcast-tag,
		.ourlana-hud-caption,
		.ourlana-hint,
		.ourlana-scan-band,
		.ourlana-plan-bar span {
			animation: none;
		}
	}
</style>
