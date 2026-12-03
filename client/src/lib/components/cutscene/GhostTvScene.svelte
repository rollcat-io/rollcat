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
	const m = $derived(layout.monitor);
	const deck = $derived.by(() => {
		const width = m.width * 1.34;
		const height = Math.max(54, Math.min(150, m.width * 0.22));
		return [
			`left:${m.left - (width - m.width) / 2}px`,
			`top:${m.top + m.height + 12}px`,
			`width:${width}px`,
			`height:${height}px`
		].join(';');
	});
</script>

<div
	class="ghost-scene pointer-events-none fixed inset-0 z-40 overflow-hidden bg-[#020506]"
	class:ghost-open={open}
	aria-hidden="true"
>
	<div class="ghost-room absolute inset-0"></div>
	<div class="ghost-wall absolute inset-0"></div>

	<div
		class="ghost-tv-glow absolute"
		style:left={`${m.left}px`}
		style:top={`${m.top}px`}
		style:width={`${m.width}px`}
		style:height={`${m.height}px`}
	></div>

	<div
		class="ghost-laptop absolute"
		style:left={`${m.left}px`}
		style:top={`${m.top}px`}
		style:width={`${m.width}px`}
		style:height={`${m.height}px`}
	>
		<div class="ghost-lid absolute -inset-x-[11px] -top-[11px] -bottom-[14px] rounded-[13px]"></div>
		<span
			class="absolute -top-[6px] left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#0d1416] shadow-[inset_0_1px_0_rgba(180,245,255,0.25)]"
		></span>
		<div
			class="ghost-hinge absolute -bottom-[16px] left-1/2 h-[9px] w-[46%] -translate-x-1/2 rounded-[3px]"
		></div>
	</div>

	<div class="ghost-deck absolute" style={deck}>
		<div class="ghost-deck-top absolute inset-0"></div>
		<div class="ghost-keyboard absolute"></div>
		<div class="ghost-trackpad absolute"></div>
		<div class="ghost-deck-lip absolute"></div>
	</div>

	<div class="ghost-cables absolute" style:left={`${m.left}px`} style:top={`${m.top}px`}>
		<svg viewBox="0 0 100 160" preserveAspectRatio="none" aria-hidden="true">
			<path d="M18 158 C4 128 34 118 24 96 C16 78 38 78 32 60" />
			<path d="M82 158 C96 130 66 122 76 100 C84 82 62 76 70 58" />
		</svg>
	</div>

	<div class="ghost-scanlines pointer-events-none absolute inset-0"></div>
	<div class="ghost-vignette pointer-events-none absolute inset-0"></div>
	<div class="ghost-flash pointer-events-none absolute inset-0"></div>
</div>

<style>
	.ghost-scene {
		opacity: 0;
		transition: opacity 1500ms ease-out;
	}

	.ghost-scene.ghost-open {
		opacity: 1;
		transition-duration: 650ms;
	}

	.ghost-room {
		background:
			radial-gradient(ellipse at 50% 42%, rgba(22, 74, 80, 0.5), transparent 62%),
			radial-gradient(ellipse at 50% 60%, #071417 0%, #020506 72%);
	}

	.ghost-wall {
		background-image:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.022) 0 1px, transparent 1px 52px),
			repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.18) 0 2px, transparent 2px 8px);
		opacity: 0.7;
	}

	.ghost-tv-glow {
		border-radius: 18px;
		box-shadow:
			0 0 0 1px rgba(125, 255, 255, 0.12),
			0 0 70px rgba(74, 222, 222, 0.22),
			0 0 180px rgba(34, 232, 255, 0.12);
		animation: ghost-glow 2.6s ease-in-out infinite;
	}

	.ghost-lid {
		background: linear-gradient(160deg, #2c3336 0%, #12181a 42%, #050808 100%);
		box-shadow:
			inset 0 1px 0 rgba(190, 245, 255, 0.18),
			inset 0 -1px 0 rgba(0, 0, 0, 0.9),
			0 18px 42px rgba(0, 0, 0, 0.65),
			0 0 44px rgba(74, 222, 222, 0.12);
	}

	.ghost-hinge {
		background: linear-gradient(180deg, #242c2e, #070b0c);
		box-shadow:
			inset 0 1px 0 rgba(190, 245, 255, 0.18),
			0 6px 14px rgba(0, 0, 0, 0.6);
	}

	.ghost-deck {
		clip-path: polygon(4% 0, 96% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #263033 0%, #141b1d 34%, #080c0d 100%);
		box-shadow: 0 26px 50px rgba(0, 0, 0, 0.65);
	}

	.ghost-deck-top {
		background: linear-gradient(180deg, rgba(74, 222, 222, 0.14), transparent 42%);
		opacity: 0.7;
	}

	.ghost-keyboard {
		left: 8%;
		right: 8%;
		top: 10%;
		height: 52%;
		border-radius: 3px;
		background-image:
			repeating-linear-gradient(90deg, rgba(180, 245, 255, 0.08) 0 1px, transparent 1px 6.25%),
			repeating-linear-gradient(0deg, rgba(180, 245, 255, 0.06) 0 1px, transparent 1px 40%);
		mix-blend-mode: screen;
		opacity: 0.55;
	}

	.ghost-trackpad {
		bottom: 12%;
		left: 50%;
		width: 22%;
		height: 34%;
		transform: translateX(-50%);
		border: 1px solid rgba(180, 245, 255, 0.15);
		border-radius: 4px;
		background: rgba(0, 0, 0, 0.2);
		box-shadow: inset 0 1px 4px rgba(0, 0, 0, 0.5);
	}

	.ghost-deck-lip {
		inset-inline: 0;
		bottom: 0;
		height: 14%;
		background: linear-gradient(180deg, transparent, rgba(74, 222, 222, 0.09));
	}

	.ghost-cables {
		width: clamp(120px, 18vw, 260px);
		height: clamp(70px, 16vh, 160px);
		opacity: 0.35;
	}

	.ghost-cables svg {
		width: 100%;
		height: 100%;
		fill: none;
		stroke: #0d3236;
		stroke-width: 2.5;
	}

	.ghost-scanlines {
		background-image: repeating-linear-gradient(
			0deg,
			rgba(180, 255, 255, 0.04) 0 1px,
			transparent 1px 4px
		);
		mix-blend-mode: screen;
		opacity: 0.6;
	}

	.ghost-vignette {
		background:
			radial-gradient(ellipse at 50% 45%, transparent 32%, rgba(0, 0, 0, 0.42) 82%, #010202 100%),
			linear-gradient(
				180deg,
				rgba(0, 0, 0, 0.3),
				transparent 30%,
				transparent 66%,
				rgba(0, 0, 0, 0.55)
			);
	}

	.ghost-flash {
		background: radial-gradient(ellipse at 50% 45%, rgba(180, 255, 255, 0.7), transparent 58%);
		animation: ghost-flash 900ms ease-out 1250ms both;
	}

	@keyframes ghost-glow {
		0%,
		100% {
			opacity: 0.65;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ghost-flash {
		from {
			opacity: 0.85;
		}
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ghost-scene {
			transition: none;
		}

		.ghost-tv-glow,
		.ghost-flash {
			animation: none;
		}
	}
</style>
