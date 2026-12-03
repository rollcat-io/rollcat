<script lang="ts">
	import { onMount } from 'svelte';
	import { toViewportPolygon, type CutsceneLayout, type CutscenePhase } from '#lib/game/cutscene';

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
	const stacked = $derived(layout.mode === 'stacked');
	const screenClip = $derived(toViewportPolygon(layout));

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onDismiss();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div
	class="ws-hud winning-son-hud pointer-events-none fixed inset-0 z-60 select-none"
	class:ws-open={open}
>
	<button
		type="button"
		class="pointer-events-auto absolute inset-0 size-full cursor-pointer border-0 bg-transparent"
		aria-label="Dismiss the cutscene"
		onclick={onDismiss}
	></button>

	{#if stacked}
		<div
			class="ws-screen-scan pointer-events-none absolute rounded-[4px]"
			style:left={`${layout.monitor.left}px`}
			style:top={`${layout.monitor.top}px`}
			style:width={`${layout.monitor.width}px`}
			style:height={`${layout.monitor.height}px`}
		></div>
	{:else}
		<div class="pointer-events-none absolute inset-0" style:clip-path={screenClip}>
			<div
				class="ws-screen-scan absolute"
				style:left={`${layout.monitor.left}px`}
				style:top={`${layout.monitor.top}px`}
				style:width={`${layout.monitor.width}px`}
				style:height={`${layout.monitor.height}px`}
			></div>
		</div>
	{/if}

	<div
		class="ws-hud-top absolute top-[calc(16px+env(safe-area-inset-top,0px))] right-[calc(16px+env(safe-area-inset-right,0px))] hidden items-center gap-3 sm:flex"
	>
		<div class="text-right leading-tight">
			<div class="font-display text-[10px] font-bold tracking-[0.28em] text-ink">
				ROLLCAT FAMILY HOME
			</div>
			<div class="mt-1 text-[8px] tracking-[0.26em] text-ink/55">LIVING ROOM · 2:47 AM</div>
		</div>
		<div
			class="grid size-10 place-items-center rounded-[10px] border-2 border-ink/70 bg-white/70 text-ink shadow-[0_0_24px_rgba(0,0,0,0.12)] backdrop-blur-[2px]"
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
				<path d="M4 21V4a1 1 0 0 1 1-1h11v18" />
				<path d="M16 21h4V7l-4-3" />
				<circle cx="12.5" cy="12" r="0.8" fill="currentColor" stroke="none" />
			</svg>
		</div>
		<span
			class="hidden items-center gap-1.5 rounded-full border border-ink/25 bg-white/65 px-2 py-1 font-display text-[8px] font-bold tracking-[0.22em] text-ink/75 sm:inline-flex"
		>
			<span class="size-1.5 animate-pulse rounded-full bg-[#e11d48]"></span>
			LIVE
		</span>
	</div>

	<div class="ws-stamp hidden md:block">NO.</div>

	<div
		class="ws-hud-caption absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(255,255,255,0.98),rgba(255,255,255,0.82)_56%,transparent)] px-[clamp(16px,4vw,56px)] pt-20 pb-[calc(18px+env(safe-area-inset-bottom,0px))]"
		aria-live="polite"
	>
		<div class="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-x-8 gap-y-3">
			<div>
				<div class="flex items-center gap-3">
					<span class="h-0.5 w-7 bg-ink"></span>
					<span class="font-display text-[9px] font-bold tracking-[0.34em] text-ink/65"
						>FAMILY UPDATE</span
					>
				</div>
				<div class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
					<span
						class="ws-title font-display text-[clamp(30px,5.2vw,62px)] leading-[0.95] font-black tracking-[0.03em] text-ink"
						>NOT WINNING</span
					>
					<span
						class="rounded-[3px] border-2 border-[#e11d48]/55 bg-[#e11d48]/8 px-2 py-1 font-display text-[clamp(10px,1.4vw,15px)] font-bold tracking-[0.2em] text-[#d31745]"
						>ANSWER: NO</span
					>
				</div>
				<div
					class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] tracking-[0.22em] text-ink/55 sm:text-[10px]"
				>
					<span>VISITOR: DAD</span>
					<span class="text-ink/25">/</span>
					<span>QUESTION: "ARE YA WINNING?"</span>
					<span class="text-ink/25">/</span>
					<span>PROGNOSIS: NGMI</span>
				</div>
			</div>
			<div
				class="ws-hint flex items-center gap-2 pb-1 font-display text-[9px] font-bold tracking-[0.26em] text-ink/55"
			>
				<span class="inline-block size-1.5 rounded-full bg-[#e11d48]"></span>
				TAP TO ALT+TAB
			</div>
		</div>
	</div>
</div>

<style>
	.ws-hud {
		opacity: 0;
		transition: opacity 1600ms ease-out;
	}

	.ws-hud.ws-open {
		opacity: 1;
		transition-duration: 700ms;
	}

	.ws-hud-top {
		animation: ws-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 800ms both;
	}

	.ws-hud-caption {
		animation: ws-caption-in 1000ms cubic-bezier(0.16, 0.9, 0.3, 1) 1200ms both;
	}

	.ws-title {
		text-shadow: 0 2px 0 rgba(255, 255, 255, 0.7);
	}

	.ws-stamp {
		position: absolute;
		right: clamp(22px, 7vw, 110px);
		bottom: clamp(180px, 27vh, 290px);
		padding: 0.05em 0.22em 0.12em;
		border: 5px solid #e11d48;
		color: #e11d48;
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(34px, 6vw, 74px);
		font-weight: 900;
		line-height: 0.9;
		letter-spacing: 0.01em;
		transform: rotate(-8deg);
		box-shadow:
			0 0 0 2px rgba(255, 255, 255, 0.7),
			0 0 34px rgba(225, 29, 72, 0.15);
		animation: ws-stamp-in 520ms cubic-bezier(0.34, 1.56, 0.64, 1) 1700ms both;
	}

	.ws-hint {
		animation: ws-hint-pulse 2.4s ease-in-out infinite;
	}

	.ws-screen-scan {
		overflow: hidden;
		background: repeating-linear-gradient(
			0deg,
			rgba(255, 255, 255, 0.045) 0 1px,
			transparent 1px 3px
		);
		mix-blend-mode: screen;
		opacity: 0.65;
	}

	.ws-screen-scan::after {
		content: '';
		position: absolute;
		inset-inline: 0;
		height: 18%;
		background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.09), transparent);
		animation: ws-scan 4.4s linear infinite;
	}

	@keyframes ws-top-in {
		from {
			opacity: 0;
			transform: translateY(-14px);
			filter: blur(4px);
		}
	}

	@keyframes ws-caption-in {
		from {
			opacity: 0;
			transform: translateY(18px);
			filter: blur(5px);
		}
	}

	@keyframes ws-stamp-in {
		from {
			opacity: 0;
			transform: rotate(-8deg) scale(1.8);
		}
		to {
			opacity: 1;
			transform: rotate(-8deg) scale(1);
		}
	}

	@keyframes ws-hint-pulse {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes ws-scan {
		from {
			transform: translateY(-120%);
		}
		to {
			transform: translateY(620%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ws-hud {
			transition: none;
		}

		.ws-hud-top,
		.ws-hud-caption,
		.ws-stamp,
		.ws-hint,
		.ws-screen-scan::after {
			animation: none;
		}
	}
</style>
