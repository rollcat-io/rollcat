<script lang="ts">
	import { onMount } from 'svelte';
	import { GHOST_TV_IMAGE, type CutsceneLayout, type CutscenePhase } from '#lib/game/cutscene';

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
	const actor = $derived.by(() => {
		const height = Math.min(monitor.top + monitor.height, layout.viewport.height * 0.9);
		const width = height * (GHOST_TV_IMAGE.width / GHOST_TV_IMAGE.height);
		return [
			`left:${monitor.left + monitor.width / 2}px`,
			`bottom:${layout.viewport.height - (monitor.top + monitor.height)}px`,
			`width:${width}px`
		].join(';');
	});

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onDismiss();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div
	class="ghost-hud ghost-tv-hud pointer-events-none fixed inset-0 z-60 select-none"
	class:ghost-hud-open={open}
>
	<button
		type="button"
		class="pointer-events-auto absolute inset-0 size-full cursor-pointer border-0 bg-transparent"
		aria-label="Dismiss the cutscene"
		onclick={onDismiss}
	></button>

	<div
		class="ghost-screen-noise pointer-events-none absolute rounded-[2px]"
		style:left={`${monitor.left}px`}
		style:top={`${monitor.top}px`}
		style:width={`${monitor.width}px`}
		style:height={`${monitor.height}px`}
	></div>

	<div class="ghost-actor" style={actor}>
		<div class="ghost-aura"></div>
		<img src={GHOST_TV_IMAGE.src} alt="" draggable="false" />
	</div>

	<div
		class="ghost-hud-top absolute top-[calc(16px+env(safe-area-inset-top,0px))] left-[calc(16px+env(safe-area-inset-left,0px))] hidden items-center gap-3 sm:flex"
	>
		<div
			class="grid size-10 place-items-center rounded-[10px] border border-ice/45 bg-black/45 text-ice shadow-[0_0_26px_rgba(34,232,255,0.22)] backdrop-blur-[2px]"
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
				<rect x="4" y="4.5" width="16" height="11" rx="1.5" />
				<path d="M2 19h20l-2-3H4l-2 3Z" />
			</svg>
		</div>
		<div class="leading-tight">
			<div class="font-display text-[10px] font-bold tracking-[0.28em] text-[#e7ffff]">
				CURSED FILE
			</div>
			<div class="mt-1 text-[8px] tracking-[0.26em] text-[#9fb7b9]">VIDEO_03.MP4 · 03:33 AM</div>
		</div>
		<span
			class="ml-1 inline-flex items-center gap-1.5 rounded-full border border-[#ff3b57]/45 bg-black/55 px-2 py-1 font-display text-[8px] font-bold tracking-[0.22em] text-[#ff8da0]"
		>
			<span class="size-1.5 animate-pulse rounded-full bg-[#ff3b57] shadow-[0_0_8px_#ff3b57]"
			></span>
			REC
		</span>
	</div>

	<div
		class="ghost-hud-caption absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(2,5,6,0.98),rgba(2,5,6,0.78)_54%,transparent)] px-[clamp(16px,4vw,56px)] pt-24 pb-[calc(18px+env(safe-area-inset-bottom,0px))]"
		aria-live="polite"
	>
		<div class="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-x-8 gap-y-3">
			<div>
				<div class="flex items-center gap-3">
					<span class="h-0.5 w-7 bg-ice shadow-[0_0_10px_var(--color-ice)]"></span>
					<span class="font-display text-[9px] font-bold tracking-[0.34em] text-[#a8e6e8]"
						>CURSED PLAYBACK</span
					>
				</div>
				<div class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
					<span
						class="ghost-title font-display text-[clamp(30px,5.2vw,62px)] leading-[0.95] font-black tracking-[0.05em] text-[#efffff]"
						>SEVEN DAYS</span
					>
					<span
						class="rounded-[3px] border border-[#ff3b57]/55 bg-[#ff3b57]/10 px-2 py-1 font-display text-[clamp(10px,1.4vw,15px)] font-bold tracking-[0.2em] text-[#ff7f96]"
						>FILE CORRUPTED</span
					>
				</div>
				<div
					class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] tracking-[0.22em] text-[#93abad] sm:text-[10px]"
				>
					<span>FILE: VIDEO_03.MP4</span>
					<span class="text-ice/35">/</span>
					<span>SOURCE: UNKNOWN</span>
					<span class="text-ice/35">/</span>
					<span>PROGNOSIS: NGMI</span>
				</div>
			</div>
			<div
				class="ghost-hint flex items-center gap-2 pb-1 font-display text-[9px] font-bold tracking-[0.26em] text-[#dffeff]/55"
			>
				<span class="inline-block size-1.5 rounded-full bg-[#ff3b57]"></span>
				TAP TO UNPLUG
			</div>
		</div>
	</div>
</div>

<style>
	.ghost-hud {
		opacity: 0;
		transition: opacity 1500ms ease-out;
	}

	.ghost-hud.ghost-hud-open {
		opacity: 1;
		transition-duration: 650ms;
	}

	.ghost-hud-top {
		animation: ghost-top-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 700ms both;
	}

	.ghost-hud-caption {
		animation: ghost-caption-in 1000ms cubic-bezier(0.16, 0.9, 0.3, 1) 1100ms both;
	}

	.ghost-title {
		text-shadow:
			0 0 34px rgba(34, 232, 255, 0.35),
			0 2px 0 rgba(0, 0, 0, 0.7);
	}

	.ghost-hint {
		animation: ghost-hint-pulse 2.1s ease-in-out infinite;
	}

	.ghost-screen-noise {
		overflow: hidden;
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.07) 0 1px, transparent 1px 3px),
			linear-gradient(180deg, rgba(160, 255, 255, 0.07), transparent 55%);
		mix-blend-mode: screen;
		opacity: 0.55;
		animation: ghost-static 900ms steps(3, end) infinite;
	}

	.ghost-screen-noise::after {
		content: '';
		position: absolute;
		inset-inline: 0;
		height: 22%;
		background: linear-gradient(180deg, transparent, rgba(200, 255, 255, 0.09), transparent);
		animation: ghost-scan 3.6s linear infinite;
	}

	.ghost-actor {
		position: absolute;
		transform-origin: 50% 100%;
		animation: ghost-emerge 5200ms cubic-bezier(0.18, 0.78, 0.22, 1) 1350ms both;
		will-change: transform, opacity;
	}

	.ghost-actor img {
		display: block;
		width: 100%;
		height: auto;
		filter: contrast(1.06) brightness(1.02) drop-shadow(0 0 28px rgba(74, 222, 222, 0.28))
			drop-shadow(0 0 70px rgba(34, 232, 255, 0.12));
		animation: ghost-drift 6s ease-in-out 6550ms infinite alternate;
	}

	.ghost-aura {
		position: absolute;
		inset: -12% -38% -8%;
		background: radial-gradient(ellipse at 50% 58%, rgba(74, 222, 222, 0.26), transparent 65%);
		filter: blur(24px);
		pointer-events: none;
	}

	@keyframes ghost-emerge {
		0% {
			opacity: 0;
			transform: translateX(-50%) scale(0.24) translateY(4%);
			filter: blur(9px) brightness(1.7);
		}
		3% {
			opacity: 0;
			transform: translateX(-50%) scale(0.4) translateY(3%);
			filter: blur(4px) brightness(1.6);
		}
		11% {
			opacity: 1;
			transform: translateX(-50%) scale(0.62) translateY(2%);
			filter: blur(2px) brightness(1.3);
		}
		58% {
			opacity: 1;
			transform: translateX(-50%) scale(0.82) translateY(1%);
			filter: blur(0.6px) brightness(1.1);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) scale(1) translateY(0);
			filter: blur(0) brightness(1);
		}
	}

	@keyframes ghost-drift {
		from {
			transform: translate(0, 0) rotate(-0.15deg);
		}
		to {
			transform: translate(1px, -2px) rotate(0.15deg);
		}
	}

	@keyframes ghost-static {
		0%,
		100% {
			opacity: 0.35;
		}
		33% {
			opacity: 0.7;
		}
		66% {
			opacity: 0.5;
		}
	}

	@keyframes ghost-scan {
		from {
			transform: translateY(-120%);
		}
		to {
			transform: translateY(520%);
		}
	}

	@keyframes ghost-top-in {
		from {
			opacity: 0;
			transform: translateY(-14px);
			filter: blur(4px);
		}
	}

	@keyframes ghost-caption-in {
		from {
			opacity: 0;
			transform: translateY(18px);
			filter: blur(5px);
		}
	}

	@keyframes ghost-hint-pulse {
		0%,
		100% {
			opacity: 0.4;
		}
		50% {
			opacity: 0.95;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ghost-hud {
			transition: none;
		}

		.ghost-hud-top,
		.ghost-hud-caption,
		.ghost-hint,
		.ghost-screen-noise,
		.ghost-screen-noise::after,
		.ghost-actor,
		.ghost-actor img {
			animation: none;
		}

		.ghost-actor {
			opacity: 1;
			transform: translateX(-50%);
		}
	}
</style>
