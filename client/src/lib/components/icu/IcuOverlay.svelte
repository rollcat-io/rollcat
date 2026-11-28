<script lang="ts">
	import { onMount } from 'svelte';
	import { ICU_LOSSES_REQUIRED } from '$app/env/public';
	import type { IcuLayout, IcuPhase } from '#lib/game/icu';

	let { layout, phase, onDismiss }: { layout: IcuLayout; phase: IcuPhase; onDismiss: () => void } =
		$props();

	let entered = $state(false);
	onMount(() => {
		const frame = requestAnimationFrame(() => {
			entered = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	const open = $derived(entered && phase !== 'closing');
	const lossWord = ICU_LOSSES_REQUIRED === 1 ? 'LOSS' : 'LOSSES';

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onDismiss();
	}

	const ecgPath =
		'M0 82 L48 82 L54 78 L60 82 L74 82 L79 70 L84 86 L89 82 L104 82 ' +
		'L110 82 L116 30 L122 104 L127 62 L133 82 L160 82 L168 82 L174 76 L181 82 ' +
		'L196 82 L202 72 L208 88 L214 82 L240 82 L248 82 L254 36 L260 100 L265 66 ' +
		'L271 82 L300 82 L308 82 L314 74 L321 82 L340 82 L347 82 L353 44 L359 96 ' +
		'L364 68 L370 82 L400 82';
</script>

<svelte:window onkeydown={onKeydown} />

<div class="icu-hud pointer-events-none fixed inset-0 z-60 select-none" class:icu-open={open}>
	<button
		type="button"
		class="pointer-events-auto absolute inset-0 size-full cursor-pointer border-0 bg-transparent"
		aria-label="Dismiss the ICU scene"
		onclick={onDismiss}
	></button>

	<div
		class="absolute"
		style:left={`${layout.monitor.left}px`}
		style:top={`${layout.monitor.top}px`}
		style:width={`${layout.monitor.width}px`}
		style:height={`${layout.monitor.height}px`}
	>
		<div class="icu-monitor-glow absolute -inset-3 rounded-[8px]"></div>

		<svg
			class="absolute inset-0 size-full overflow-visible"
			viewBox="0 0 400 120"
			preserveAspectRatio="none"
			aria-hidden="true"
		>
			<path d={ecgPath} class="icu-ecg-base" vector-effect="non-scaling-stroke" />
			<path d={ecgPath} class="icu-ecg-trace" pathLength="100" vector-effect="non-scaling-stroke" />
		</svg>

		<div class="icu-screen-scan pointer-events-none absolute inset-0 overflow-hidden">
			<div class="icu-scan-band absolute inset-x-0 h-[18%]"></div>
		</div>

		<div
			class="absolute top-1.5 left-2 flex items-center gap-2 rounded-[3px] bg-black/40 px-1.5 py-0.5 font-display text-[8px] leading-none tracking-[0.14em] text-[#ff92ad] backdrop-blur-[1px] [text-shadow:0_0_6px_rgba(255,46,88,0.6)]"
		>
			<span>♥ 44</span>
			<span class="text-[#ffb8c9]/65">SpO₂ 68</span>
		</div>
		<span
			class="absolute right-2 bottom-1.5 font-display text-[7px] tracking-[0.2em] text-[#ff6b89]/70"
			>ROLLCAT VITALS</span
		>
	</div>

	<div
		class="icu-hud-top pointer-events-none absolute top-[calc(16px+env(safe-area-inset-top,0px))] left-[calc(16px+env(safe-area-inset-left,0px))] flex items-center gap-3"
	>
		<div
			class="grid size-10 place-items-center rounded-[10px] border border-hot/55 bg-hot/12 text-hot shadow-[0_0_24px_rgba(255,46,136,0.22)] backdrop-blur-[2px]"
		>
			<svg
				viewBox="0 0 24 24"
				class="size-5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.4"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="M12 5v14M5 12h14" />
			</svg>
		</div>
		<div class="leading-tight">
			<div class="font-display text-[10px] font-bold tracking-[0.28em] text-[#ffe4ea]">
				ROLLCAT GENERAL
			</div>
			<div class="mt-1 text-[8px] tracking-[0.26em] text-[#a6abc9]">INTENSIVE CARE · BED 03</div>
		</div>
		<span
			class="ml-1 hidden items-center gap-1.5 rounded-full border border-hot/35 bg-black/40 px-2 py-1 font-display text-[8px] font-bold tracking-[0.22em] text-[#ff9ab4] sm:inline-flex"
		>
			<span class="size-1.5 animate-pulse rounded-full bg-hot shadow-[0_0_8px_var(--color-hot)]"
			></span>
			LIVE
		</span>
	</div>

	<div
		class="icu-hud-caption absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(3,1,8,0.96),rgba(3,1,8,0.66)_56%,transparent)] px-[clamp(16px,4vw,56px)] pt-20 pb-[calc(18px+env(safe-area-inset-bottom,0px))]"
		aria-live="polite"
	>
		<div class="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-x-8 gap-y-3">
			<div>
				<div class="flex items-center gap-3">
					<span class="h-0.5 w-7 bg-hot shadow-[0_0_10px_var(--color-hot)]"></span>
					<span class="font-display text-[9px] font-bold tracking-[0.34em] text-[#ff9bb4]"
						>PATIENT UPDATE</span
					>
				</div>
				<div class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
					<span
						class="icu-title font-display text-[clamp(30px,5.2vw,62px)] leading-[0.95] font-black tracking-[0.05em] text-[#fff1f3]"
						>DOWN BAD</span
					>
					<span
						class="rounded-[3px] border border-hot/50 bg-hot/10 px-2 py-1 font-display text-[clamp(10px,1.4vw,15px)] font-bold tracking-[0.2em] text-hot"
						>×{ICU_LOSSES_REQUIRED} {lossWord}</span
					>
				</div>
				<div
					class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] tracking-[0.22em] text-[#a4a9c7] sm:text-[10px]"
				>
					<span>{ICU_LOSSES_REQUIRED} IN A ROW</span>
					<span class="text-hot/50">/</span>
					<span>VITALS: LIVE CHART</span>
					<span class="text-hot/50">/</span>
					<span>PROGNOSIS: NGMI</span>
				</div>
			</div>
			<div
				class="icu-hint flex items-center gap-2 pb-1 font-display text-[9px] font-bold tracking-[0.26em] text-[#e7eaff]/65"
			>
				<span class="inline-block size-1.5 rounded-full bg-hot shadow-[0_0_8px_var(--color-hot)]"
				></span>
				TAP TO WAKE UP
			</div>
		</div>
	</div>
</div>

<style>
	.icu-hud {
		opacity: 0;
		transition: opacity 1600ms ease-out;
	}

	.icu-hud.icu-open {
		opacity: 1;
		transition-duration: 800ms;
	}

	.icu-hud-top {
		animation: icu-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 900ms both;
	}

	.icu-hud-caption {
		animation: icu-caption-in 1000ms cubic-bezier(0.16, 0.9, 0.3, 1) 1300ms both;
	}

	.icu-title {
		text-shadow:
			0 0 30px rgba(255, 46, 136, 0.42),
			0 2px 0 rgba(0, 0, 0, 0.55);
	}

	.icu-hint {
		animation: icu-hint-pulse 2.4s ease-in-out infinite;
	}

	.icu-monitor-glow {
		box-shadow:
			0 0 0 1px rgba(255, 46, 88, 0.15),
			0 0 26px rgba(255, 46, 88, 0.18),
			inset 0 0 28px rgba(255, 46, 88, 0.12);
		animation: icu-heart 1.4s ease-in-out infinite;
	}

	.icu-ecg-base {
		fill: none;
		stroke: #ff2e5c;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
		opacity: 0.55;
		filter: drop-shadow(0 0 4px rgba(255, 46, 88, 0.8));
	}

	.icu-ecg-trace {
		fill: none;
		stroke: #ff9db0;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 8 92;
		stroke-dashoffset: 100;
		filter: drop-shadow(0 0 6px rgba(255, 46, 88, 0.95));
		animation: icu-ecg 3.8s linear infinite;
	}

	.icu-screen-scan {
		mix-blend-mode: screen;
	}

	.icu-scan-band {
		background: linear-gradient(180deg, transparent, rgba(255, 92, 124, 0.12), transparent);
		animation: icu-scan 4.4s linear infinite;
	}

	@keyframes icu-top-in {
		from {
			opacity: 0;
			transform: translateY(-14px);
			filter: blur(4px);
		}
	}

	@keyframes icu-caption-in {
		from {
			opacity: 0;
			transform: translateY(18px);
			filter: blur(5px);
		}
	}

	@keyframes icu-hint-pulse {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes icu-heart {
		0%,
		34%,
		100% {
			box-shadow:
				0 0 0 1px rgba(255, 46, 88, 0.15),
				0 0 26px rgba(255, 46, 88, 0.18),
				inset 0 0 28px rgba(255, 46, 88, 0.12);
		}
		8%,
		22% {
			box-shadow:
				0 0 0 1px rgba(255, 46, 88, 0.5),
				0 0 46px rgba(255, 46, 88, 0.42),
				inset 0 0 54px rgba(255, 46, 88, 0.3);
		}
	}

	@keyframes icu-ecg {
		to {
			stroke-dashoffset: 0;
		}
	}

	@keyframes icu-scan {
		from {
			transform: translateY(-120%);
		}
		to {
			transform: translateY(620%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.icu-hud {
			transition: none;
		}

		.icu-hud-top,
		.icu-hud-caption,
		.icu-hint,
		.icu-monitor-glow,
		.icu-ecg-trace,
		.icu-scan-band {
			animation: none;
		}
	}
</style>
