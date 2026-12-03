<script lang="ts">
	import { onMount } from 'svelte';
	import {
		OURLANA_EMBLEM,
		OURLANA_IMAGE,
		type CutsceneLayout,
		type CutscenePhase
	} from '#lib/game/cutscene';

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
	const m = $derived(layout.monitor);
	const bandHeight = $derived(Math.max(m.top - 8, 180));
</script>

<div
	class="ourlana-scene pointer-events-none fixed inset-0 z-40 overflow-hidden bg-[#4a0608]"
	class:ourlana-open={open}
	aria-hidden="true"
>
	{#if stacked}
		<img
			src={OURLANA_IMAGE.src}
			alt=""
			class="ourlana-fill absolute inset-0 size-full object-cover"
			style="object-position: 40% 28%"
			draggable="false"
		/>
		<div class="ourlana-fill-shade absolute inset-0"></div>

		<div
			class="ourlana-band absolute inset-x-0 top-0 overflow-hidden"
			style:height={`${bandHeight}px`}
		>
			<img
				src={OURLANA_IMAGE.src}
				alt=""
				class="ourlana-band-art size-full object-cover"
				style="object-position: 38% 26%"
				draggable="false"
			/>
			<div class="ourlana-band-fade absolute inset-0"></div>
		</div>
	{:else}
		<img
			src={OURLANA_IMAGE.src}
			alt=""
			class="ourlana-art absolute inset-0 size-full object-cover"
			style:object-position={`${layout.focus.x}% ${layout.focus.y}%`}
			draggable="false"
		/>
		<div class="ourlana-art-shade absolute inset-0"></div>
	{/if}

	<img src={OURLANA_EMBLEM.src} alt="" class="ourlana-stamp absolute" draggable="false" />

	<div class="ourlana-glow absolute inset-0"></div>

	<div
		class="ourlana-plaque absolute flex items-center gap-2"
		style:left={`${m.left + m.width / 2}px`}
		style:top={`${m.top - 46}px`}
	>
		<img src={OURLANA_EMBLEM.src} alt="" class="ourlana-plaque-seal" draggable="false" />
		<span>PEOPLE'S BROADCAST · POLITBURO LIVE</span>
	</div>

	<div
		class="ourlana-broadcast absolute"
		style:left={`${m.left - 20}px`}
		style:top={`${m.top - 20}px`}
		style:width={`${m.width + 40}px`}
		style:height={`${m.height + 40}px`}
	>
		<div class="ourlana-halo absolute -inset-8 rounded-[30px]"></div>
		<div class="ourlana-mat absolute inset-0 rounded-[16px]"></div>
		<span class="ourlana-bolt ourlana-bolt-tl"></span>
		<span class="ourlana-bolt ourlana-bolt-tr"></span>
		<span class="ourlana-bolt ourlana-bolt-bl"></span>
		<span class="ourlana-bolt ourlana-bolt-br"></span>
	</div>

	<div class="ourlana-vignette absolute inset-0"></div>
	<div class="ourlana-grain absolute inset-0"></div>
	<div class="ourlana-flash absolute inset-0"></div>
</div>

<style>
	.ourlana-scene {
		opacity: 0;
		transition: opacity 1600ms ease-out;
	}

	.ourlana-scene.ourlana-open {
		opacity: 1;
		transition-duration: 700ms;
	}

	.ourlana-art,
	.ourlana-band-art {
		filter: saturate(1.08) contrast(1.05) brightness(0.94);
	}

	.ourlana-art {
		animation: ourlana-drift 16s ease-out both;
	}

	.ourlana-fill {
		transform: scale(1.14);
		filter: blur(26px) saturate(0.9) brightness(0.42);
	}

	.ourlana-fill-shade {
		background: linear-gradient(180deg, rgba(52, 4, 6, 0.24), rgba(34, 2, 4, 0.9));
	}

	.ourlana-band {
		animation: ourlana-band-in 1300ms cubic-bezier(0.18, 0.85, 0.26, 1) both;
	}

	.ourlana-band-fade {
		background:
			linear-gradient(180deg, transparent 62%, rgba(58, 3, 6, 0.92) 100%),
			radial-gradient(ellipse at 34% 30%, transparent 30%, rgba(44, 2, 5, 0.3) 100%);
	}

	.ourlana-art-shade {
		background:
			radial-gradient(ellipse at 50% 30%, transparent 42%, rgba(58, 3, 6, 0.3) 100%),
			linear-gradient(
				180deg,
				rgba(58, 3, 6, 0.08),
				transparent 32%,
				transparent 66%,
				rgba(42, 2, 4, 0.55)
			);
	}

	.ourlana-stamp {
		top: -9%;
		right: -7%;
		width: min(54vw, 540px);
		opacity: 0.17;
		transform: rotate(-9deg);
		filter: saturate(0.85) contrast(1.05);
		mix-blend-mode: screen;
		animation: ourlana-stamp-in 2200ms cubic-bezier(0.2, 0.8, 0.3, 1) 250ms both;
	}

	.ourlana-glow {
		background:
			radial-gradient(ellipse at 78% 6%, rgba(255, 212, 110, 0.2), transparent 48%),
			radial-gradient(ellipse at 18% 82%, rgba(255, 84, 64, 0.2), transparent 52%);
		mix-blend-mode: screen;
		animation: ourlana-glow 5.6s ease-in-out infinite;
	}

	.ourlana-plaque {
		z-index: 1;
		transform: translateX(-50%);
		padding: 6px 12px 6px 7px;
		border: 1px solid rgba(246, 205, 104, 0.75);
		border-radius: 4px;
		background: linear-gradient(180deg, rgba(58, 4, 7, 0.94), rgba(29, 2, 4, 0.94));
		box-shadow:
			0 0 0 1px rgba(20, 1, 2, 0.8),
			0 10px 28px rgba(14, 1, 2, 0.55),
			0 0 26px rgba(255, 190, 90, 0.16);
		color: #f8dfa0;
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(7px, 0.85vw, 10px);
		font-weight: 700;
		letter-spacing: 0.24em;
		white-space: nowrap;
		animation: ourlana-plaque-in 900ms cubic-bezier(0.16, 0.9, 0.3, 1) 900ms both;
	}

	.ourlana-plaque-seal {
		width: 18px;
		height: 18px;
		border-radius: 999px;
		object-fit: cover;
		filter: saturate(0.85) brightness(1.08);
		box-shadow: 0 0 0 1px rgba(248, 223, 160, 0.5);
	}

	.ourlana-broadcast {
		pointer-events: none;
	}

	.ourlana-mat {
		border: 3px solid #e8bd52;
		background: linear-gradient(160deg, #2a0305 0%, #160103 58%, #3a0508 100%);
		box-shadow:
			0 0 0 1px rgba(24, 1, 2, 0.9),
			inset 0 0 0 1px rgba(255, 231, 168, 0.28),
			0 26px 70px rgba(10, 0, 1, 0.6),
			0 0 46px rgba(255, 186, 80, 0.18);
		animation: ourlana-frame-in 1000ms cubic-bezier(0.16, 0.9, 0.3, 1) 450ms both;
	}

	.ourlana-halo {
		background: radial-gradient(ellipse at 50% 50%, rgba(255, 201, 101, 0.3), transparent 68%);
		filter: blur(20px);
		animation: ourlana-halo 3.4s ease-in-out infinite;
	}

	.ourlana-bolt {
		position: absolute;
		width: 5px;
		height: 5px;
		border-radius: 999px;
		background: #f6d889;
		box-shadow: 0 0 8px rgba(255, 210, 120, 0.8);
	}

	.ourlana-bolt-tl {
		top: 8px;
		left: 8px;
	}

	.ourlana-bolt-tr {
		top: 8px;
		right: 8px;
	}

	.ourlana-bolt-bl {
		bottom: 8px;
		left: 8px;
	}

	.ourlana-bolt-br {
		right: 8px;
		bottom: 8px;
	}

	.ourlana-vignette {
		background:
			radial-gradient(
				ellipse at 50% 42%,
				transparent 36%,
				rgba(50, 2, 5, 0.32) 74%,
				rgba(24, 0, 2, 0.76) 100%
			),
			linear-gradient(
				180deg,
				rgba(48, 2, 4, 0.24),
				transparent 22%,
				transparent 68%,
				rgba(36, 1, 3, 0.66)
			);
	}

	.ourlana-grain {
		background-image:
			repeating-linear-gradient(0deg, rgba(255, 235, 190, 0.035) 0 1px, transparent 1px 3px),
			repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.03) 0 1px, transparent 1px 4px);
		mix-blend-mode: overlay;
		opacity: 0.75;
	}

	.ourlana-flash {
		background: radial-gradient(ellipse at 50% 42%, rgba(255, 240, 210, 0.66), transparent 58%);
		animation: ourlana-flash 1200ms ease-out 150ms both;
	}

	@keyframes ourlana-drift {
		from {
			transform: scale(1.02);
		}
		to {
			transform: scale(1.09);
		}
	}

	@keyframes ourlana-band-in {
		from {
			opacity: 0;
			transform: translateY(-18px) scale(1.04);
			filter: blur(8px);
		}
	}

	@keyframes ourlana-stamp-in {
		from {
			opacity: 0;
			transform: rotate(-16deg) scale(1.16);
		}
	}

	@keyframes ourlana-glow {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ourlana-halo {
		0%,
		100% {
			opacity: 0.5;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ourlana-plaque-in {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(10px);
		}
	}

	@keyframes ourlana-frame-in {
		from {
			opacity: 0;
			transform: scale(1.06);
		}
	}

	@keyframes ourlana-flash {
		from {
			opacity: 0.85;
		}
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ourlana-scene {
			transition: none;
		}

		.ourlana-art,
		.ourlana-band,
		.ourlana-stamp,
		.ourlana-glow,
		.ourlana-halo,
		.ourlana-plaque,
		.ourlana-mat,
		.ourlana-flash {
			animation: none;
		}
	}
</style>
