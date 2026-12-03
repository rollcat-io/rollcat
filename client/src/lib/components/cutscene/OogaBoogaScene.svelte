<script lang="ts">
	import { onMount } from 'svelte';
	import { OOGA_BOOGA_IMAGE, type CutsceneLayout, type CutscenePhase } from '#lib/game/cutscene';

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
	const bandHeight = $derived(Math.max(m.top - 6, 180));

	const motes = [
		{ x: 6, y: 62, size: 3, delay: 0, duration: 11, drift: 26 },
		{ x: 14, y: 84, size: 2, delay: 2.4, duration: 9, drift: -18 },
		{ x: 22, y: 48, size: 4, delay: 4.1, duration: 13, drift: 32 },
		{ x: 31, y: 72, size: 2, delay: 1.2, duration: 10, drift: -24 },
		{ x: 39, y: 38, size: 3, delay: 5.6, duration: 12, drift: 20 },
		{ x: 47, y: 88, size: 2, delay: 3.3, duration: 9, drift: -14 },
		{ x: 54, y: 54, size: 4, delay: 0.8, duration: 14, drift: 28 },
		{ x: 61, y: 24, size: 2, delay: 6.4, duration: 10, drift: -20 },
		{ x: 68, y: 70, size: 3, delay: 2.9, duration: 11, drift: 22 },
		{ x: 74, y: 44, size: 2, delay: 4.8, duration: 12, drift: -26 },
		{ x: 81, y: 82, size: 4, delay: 1.7, duration: 13, drift: 18 },
		{ x: 88, y: 34, size: 2, delay: 5.1, duration: 9, drift: -22 },
		{ x: 94, y: 60, size: 3, delay: 0.4, duration: 12, drift: 30 }
	];

	function moteStyle(mote: (typeof motes)[number]): string {
		return [
			`left:${mote.x}%`,
			`top:${mote.y}%`,
			`width:${mote.size}px`,
			`height:${mote.size}px`,
			`--ooga-delay:-${mote.delay}s`,
			`--ooga-duration:${mote.duration}s`,
			`--ooga-drift:${mote.drift}px`
		].join(';');
	}
</script>

<div
	class="ooga-scene pointer-events-none fixed inset-0 z-40 overflow-hidden bg-[#1a0e06]"
	class:ooga-open={open}
	aria-hidden="true"
>
	{#if stacked}
		<img
			src={OOGA_BOOGA_IMAGE.src}
			alt=""
			class="ooga-fill absolute inset-0 size-full object-cover"
			style="object-position: 42% 38%"
			draggable="false"
		/>
		<div class="ooga-fill-shade absolute inset-0"></div>

		<div
			class="ooga-band absolute inset-x-0 top-0 overflow-hidden"
			style:height={`${bandHeight}px`}
		>
			<img
				src={OOGA_BOOGA_IMAGE.src}
				alt=""
				class="ooga-band-art size-full object-cover"
				style="object-position: 38% 32%"
				draggable="false"
			/>
			<div class="ooga-band-fade absolute inset-0"></div>
		</div>

		<div
			class="ooga-portal absolute"
			style:left={`${m.left}px`}
			style:top={`${m.top}px`}
			style:width={`${m.width}px`}
			style:height={`${m.height}px`}
		>
			<div class="ooga-portal-halo absolute -inset-[18px] rounded-[34px]"></div>
			<div class="ooga-portal-rim absolute -inset-[7px] rounded-[25px]"></div>
		</div>
	{:else}
		<img
			src={OOGA_BOOGA_IMAGE.src}
			alt=""
			class="ooga-art absolute inset-0 size-full object-cover"
			style:object-position={`${layout.focus.x}% ${layout.focus.y}%`}
			draggable="false"
		/>

		<div
			class="ooga-moon-halo absolute rounded-full"
			style:left={`${m.left}px`}
			style:top={`${m.top}px`}
			style:width={`${m.width}px`}
			style:height={`${m.height}px`}
		></div>

		<div
			class="ooga-ripples absolute rounded-full"
			style:left={`${m.left}px`}
			style:top={`${m.top}px`}
			style:width={`${m.width}px`}
			style:height={`${m.height}px`}
		>
			<span></span>
			<span></span>
			<span></span>
		</div>
	{/if}

	<div class="ooga-sun absolute inset-0"></div>

	{#each motes as mote (mote.x)}
		<span class="ooga-mote absolute rounded-full" style={moteStyle(mote)}></span>
	{/each}

	<div class="ooga-vignette absolute inset-0"></div>
	<div class="ooga-grain absolute inset-0"></div>
	<div class="ooga-flash absolute inset-0"></div>
</div>

<style>
	.ooga-scene {
		opacity: 0;
		transition: opacity 1600ms ease-out;
	}

	.ooga-scene.ooga-open {
		opacity: 1;
		transition-duration: 700ms;
	}

	.ooga-art,
	.ooga-band-art {
		filter: saturate(1.06) contrast(1.04) brightness(0.98);
	}

	.ooga-fill {
		transform: scale(1.12);
		filter: blur(26px) saturate(0.8) brightness(0.5);
	}

	.ooga-fill-shade {
		background: linear-gradient(180deg, rgba(18, 9, 3, 0.28), rgba(18, 9, 3, 0.82));
	}

	.ooga-band {
		animation: ooga-band-in 1400ms cubic-bezier(0.18, 0.85, 0.26, 1) both;
	}

	.ooga-band-fade {
		background:
			linear-gradient(180deg, transparent 58%, rgba(24, 12, 4, 0.9) 100%),
			radial-gradient(ellipse at 30% 24%, transparent 32%, rgba(20, 10, 3, 0.24) 100%);
	}

	.ooga-portal-halo {
		background: radial-gradient(ellipse at 50% 50%, rgba(255, 240, 189, 0.24), transparent 66%);
		filter: blur(18px);
		animation: ooga-halo 3.4s ease-in-out infinite;
	}

	.ooga-portal-rim {
		border: 1px solid rgba(255, 233, 172, 0.34);
		background: linear-gradient(160deg, rgba(255, 226, 156, 0.16), rgba(50, 29, 10, 0.34));
		box-shadow:
			inset 0 1px 0 rgba(255, 246, 214, 0.4),
			0 18px 44px rgba(12, 6, 2, 0.55),
			0 0 42px rgba(255, 228, 163, 0.2);
	}

	.ooga-moon-halo {
		box-shadow:
			0 0 42px 10px rgba(255, 244, 209, 0.28),
			0 0 120px 34px rgba(255, 219, 141, 0.16);
		animation: ooga-halo 3.6s ease-in-out infinite;
	}

	.ooga-ripples span {
		position: absolute;
		inset: -1px;
		border: 1px solid rgba(255, 246, 214, 0.5);
		border-radius: 999px;
		opacity: 0;
		animation: ooga-ripple 4.6s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
	}

	.ooga-ripples span:nth-child(2) {
		animation-delay: 1.5s;
	}

	.ooga-ripples span:nth-child(3) {
		animation-delay: 3s;
	}

	.ooga-sun {
		background:
			radial-gradient(ellipse at 62% 16%, rgba(255, 224, 145, 0.22), transparent 52%),
			linear-gradient(180deg, transparent 62%, rgba(74, 22, 5, 0.24) 100%);
		mix-blend-mode: screen;
		animation: ooga-sun 6.4s ease-in-out infinite;
	}

	.ooga-mote {
		background: rgba(255, 240, 198, 0.7);
		box-shadow: 0 0 8px rgba(255, 218, 138, 0.65);
		opacity: 0;
		animation: ooga-mote var(--ooga-duration) linear var(--ooga-delay) infinite;
	}

	.ooga-vignette {
		background:
			radial-gradient(
				ellipse at 50% 44%,
				transparent 38%,
				rgba(24, 9, 2, 0.34) 78%,
				rgba(10, 4, 1, 0.72) 100%
			),
			linear-gradient(
				180deg,
				rgba(20, 9, 2, 0.18),
				transparent 24%,
				transparent 70%,
				rgba(14, 6, 1, 0.62)
			);
	}

	.ooga-grain {
		background-image:
			repeating-linear-gradient(0deg, rgba(255, 240, 200, 0.03) 0 1px, transparent 1px 3px),
			repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.025) 0 1px, transparent 1px 4px);
		mix-blend-mode: overlay;
		opacity: 0.7;
	}

	.ooga-flash {
		background: radial-gradient(ellipse at 76% 22%, rgba(255, 250, 229, 0.72), transparent 52%);
		animation: ooga-flash 1100ms ease-out 250ms both;
	}

	@keyframes ooga-band-in {
		from {
			opacity: 0;
			transform: translateY(-18px) scale(1.04);
			filter: blur(8px);
		}
	}

	@keyframes ooga-halo {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ooga-ripple {
		0% {
			opacity: 0;
			transform: scale(0.92);
		}
		14% {
			opacity: 0.55;
		}
		100% {
			opacity: 0;
			transform: scale(2.1);
		}
	}

	@keyframes ooga-sun {
		0%,
		100% {
			opacity: 0.6;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ooga-mote {
		0% {
			opacity: 0;
			transform: translate3d(0, 24px, 0);
		}
		12% {
			opacity: 0.7;
		}
		70% {
			opacity: 0.45;
		}
		100% {
			opacity: 0;
			transform: translate3d(var(--ooga-drift), -140px, 0);
		}
	}

	@keyframes ooga-flash {
		from {
			opacity: 0.8;
		}
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ooga-scene {
			transition: none;
		}

		.ooga-band,
		.ooga-portal-halo,
		.ooga-moon-halo,
		.ooga-ripples span,
		.ooga-sun,
		.ooga-mote,
		.ooga-flash {
			animation: none;
		}

		.ooga-mote {
			opacity: 0.4;
		}
	}
</style>
