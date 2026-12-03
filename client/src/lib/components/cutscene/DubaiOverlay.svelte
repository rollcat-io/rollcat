<script lang="ts">
	import { onMount } from 'svelte';
	import { type CutsceneLayout, type CutscenePhase } from '#lib/game/cutscene';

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
	const m = $derived(layout.monitor);

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onDismiss();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div
	class="dubai-hud pointer-events-none fixed inset-0 z-60 select-none"
	class:dubai-hud-open={open}
>
	<button
		type="button"
		class="pointer-events-auto absolute inset-0 size-full cursor-pointer border-0 bg-transparent"
		aria-label="Dismiss the cutscene"
		onclick={onDismiss}
	></button>

	<div
		class="dubai-badge absolute top-[calc(16px+env(safe-area-inset-top,0px))] right-[calc(16px+env(safe-area-inset-right,0px))] hidden items-center gap-2 sm:flex"
	>
		<span class="dubai-live-dot"></span>
		<span>DUBAI PUMP · LIVE</span>
	</div>

	<div
		class="dubai-frame-tag absolute top-[calc(16px+env(safe-area-inset-top,0px))] left-[calc(16px+env(safe-area-inset-left,0px))]"
	>
		<div class="dubai-frame-title">BURJ KHALIFA</div>
		<div class="dubai-frame-meta">828 M · DUBAI · 25.1972° N, 55.2744° E</div>
	</div>

	<div
		class="dubai-caption absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(3,4,12,0.98),rgba(4,6,16,0.82)_54%,transparent)] px-[clamp(16px,4vw,56px)] pt-24 pb-[calc(16px+env(safe-area-inset-bottom,0px))]"
		aria-live="polite"
	>
		<div class="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-x-8 gap-y-3">
			<div>
				<div class="flex items-center gap-3">
					<span class="h-0.5 w-7 bg-[#31e6a2] shadow-[0_0_12px_rgba(49,230,162,0.8)]"></span>
					<span class="dubai-eyebrow">MARKET ALERT · SOL / USDT</span>
				</div>
				<div class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
					<span class="dubai-headline">HABIBI, COME TO DUBAI</span>
					<span class="dubai-pill">100x LONG</span>
				</div>
				<div class="dubai-stats mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
					<span>ENTRY: $128.00</span>
					<span class="text-white/25">/</span>
					<span>TOP: $305.00</span>
					<span class="text-white/25">/</span>
					<span class="text-[#ff4d70]">EXIT: LIQUIDATED</span>
					<span class="text-white/25">/</span>
					<span>VIEWS: 8,828,000</span>
				</div>
			</div>
			<div class="dubai-hint flex items-center gap-2 pb-1">
				<span
					class="inline-block size-1.5 rounded-full bg-[#31e6a2] shadow-[0_0_9px_rgba(49,230,162,0.9)]"
				></span>
				TAP TO COME TO DUBAI
			</div>
		</div>

		<div class="dubai-progress mx-auto mt-4 max-w-[1180px]">
			<span></span>
		</div>
	</div>

	<div
		class="dubai-chart-corner dubai-corner-tl absolute"
		style:left={`${m.left}px`}
		style:top={`${m.top}px`}
	></div>
	<div
		class="dubai-chart-corner dubai-corner-tr absolute"
		style:left={`${m.left + m.width}px`}
		style:top={`${m.top}px`}
	></div>
	<div
		class="dubai-chart-corner dubai-corner-bl absolute"
		style:left={`${m.left}px`}
		style:top={`${m.top + m.height}px`}
	></div>
	<div
		class="dubai-chart-corner dubai-corner-br absolute"
		style:left={`${m.left + m.width}px`}
		style:top={`${m.top + m.height}px`}
	></div>
</div>

<style>
	.dubai-hud {
		opacity: 0;
		transition: opacity 1500ms ease-out;
	}

	.dubai-hud.dubai-hud-open {
		opacity: 1;
		transition-duration: 650ms;
	}

	.dubai-badge {
		animation: dubai-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 850ms both;
		padding: 5px 10px;
		border: 1px solid rgba(49, 230, 162, 0.42);
		border-radius: 999px;
		background: rgba(4, 8, 14, 0.66);
		backdrop-filter: blur(3px);
		color: #b9ffdf;
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(7px, 0.85vw, 10px);
		font-weight: 700;
		letter-spacing: 0.22em;
	}

	.dubai-live-dot {
		width: 6px;
		height: 6px;
		border-radius: 999px;
		background: #ff3b62;
		box-shadow: 0 0 9px #ff3b62;
		animation: dubai-blink 1.1s steps(2, start) infinite;
	}

	.dubai-frame-tag {
		animation: dubai-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 800ms both;
	}

	.dubai-frame-title {
		color: #f3f7ff;
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(13px, 1.7vw, 20px);
		font-weight: 800;
		letter-spacing: 0.2em;
		line-height: 1;
		text-shadow: 0 2px 14px rgba(0, 0, 0, 0.8);
	}

	.dubai-frame-meta {
		margin-top: 5px;
		color: rgba(196, 212, 240, 0.62);
		font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
		font-size: clamp(6px, 0.72vw, 9px);
		font-weight: 600;
		letter-spacing: 0.14em;
	}

	.dubai-caption {
		animation: dubai-caption-in 1000ms cubic-bezier(0.16, 0.9, 0.3, 1) 1100ms both;
	}

	.dubai-eyebrow {
		color: rgba(161, 255, 215, 0.82);
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(8px, 1vw, 11px);
		font-weight: 700;
		letter-spacing: 0.32em;
	}

	.dubai-headline {
		color: #f4f8ff;
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(28px, 5vw, 60px);
		font-weight: 900;
		letter-spacing: 0.015em;
		line-height: 0.95;
		text-shadow:
			0 0 36px rgba(49, 230, 162, 0.28),
			0 2px 0 rgba(2, 4, 10, 0.8);
	}

	.dubai-pill {
		padding: 3px 9px;
		border: 1px solid rgba(255, 59, 98, 0.55);
		border-radius: 3px;
		background: rgba(255, 59, 98, 0.12);
		color: #ff8299;
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(9px, 1.3vw, 14px);
		font-weight: 800;
		letter-spacing: 0.18em;
	}

	.dubai-stats {
		color: rgba(196, 212, 240, 0.68);
		font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
		font-size: clamp(7px, 0.88vw, 10px);
		font-weight: 600;
		letter-spacing: 0.13em;
	}

	.dubai-hint {
		color: rgba(214, 255, 235, 0.7);
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(8px, 0.95vw, 10px);
		font-weight: 700;
		letter-spacing: 0.26em;
		animation: dubai-pulse 2.3s ease-in-out infinite;
	}

	.dubai-progress {
		position: relative;
		height: 2px;
		overflow: hidden;
		border-radius: 999px;
		background: rgba(180, 214, 255, 0.16);
	}

	.dubai-progress span {
		position: absolute;
		inset: 0;
		transform-origin: 0 50%;
		background: linear-gradient(90deg, #31e6a2, #ff3b62);
		box-shadow: 0 0 12px rgba(49, 230, 162, 0.55);
		animation: dubai-progress 9.2s linear both;
	}

	.dubai-chart-corner {
		width: 14px;
		height: 14px;
		border-color: rgba(214, 235, 255, 0.5);
		border-style: solid;
		border-width: 0;
		transform: translate(-50%, -50%);
		opacity: 0;
		animation: dubai-corner-in 500ms ease-out 700ms both;
	}

	.dubai-corner-tl {
		border-top-width: 1px;
		border-left-width: 1px;
	}

	.dubai-corner-tr {
		border-top-width: 1px;
		border-right-width: 1px;
	}

	.dubai-corner-bl {
		border-bottom-width: 1px;
		border-left-width: 1px;
	}

	.dubai-corner-br {
		border-bottom-width: 1px;
		border-right-width: 1px;
	}

	@keyframes dubai-top-in {
		from {
			opacity: 0;
			transform: translateY(-12px);
			filter: blur(4px);
		}
	}

	@keyframes dubai-caption-in {
		from {
			opacity: 0;
			transform: translateY(18px);
			filter: blur(5px);
		}
	}

	@keyframes dubai-blink {
		50% {
			opacity: 0.2;
		}
	}

	@keyframes dubai-pulse {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes dubai-progress {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}

	@keyframes dubai-corner-in {
		from {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
		}
	}

	@media (max-height: 520px) {
		.dubai-caption {
			padding-top: 2.5rem;
		}

		.dubai-headline {
			font-size: clamp(22px, 6vh, 34px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dubai-hud {
			transition: none;
		}

		.dubai-badge,
		.dubai-live-dot,
		.dubai-frame-tag,
		.dubai-caption,
		.dubai-hint,
		.dubai-progress span,
		.dubai-chart-corner {
			animation: none;
			opacity: 1;
		}
	}
</style>
