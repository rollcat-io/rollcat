<script lang="ts">
	import { formatSol } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game, market } = useGameContext();

	type Intent = 'up' | 'down';

	const active = $derived(game.active);
	const config = $derived(game.config);
	const mode = $derived(game.mode);
	const tied = $derived(Boolean(active) && game.isTied);
	const losing = $derived(Boolean(active) && !tied && !game.isWinning);
	const livePaused = $derived(mode === 'live' && !config?.playEnabled);
	const waitingForPrice = $derived(market.price === null);
	const blocked = $derived(game.placing || livePaused || waitingForPrice);
	const spinning = $derived(active !== null);

	const ringRadius = 90;
	const ringLength = 2 * Math.PI * ringRadius;
	const ringOffset = $derived(ringLength * game.roundProgress);
	const secondsLeft = $derived((game.remainingMs / 1000).toFixed(game.remainingMs < 3000 ? 1 : 0));
	const delta = $derived(game.deltaPercent);

	const THRESHOLD = 32;
	const MAX_TRAVEL = 48;
	let dragging = $state(false);
	let dragY = $state(0);
	let intent = $state<Intent | null>(null);
	let pointerId: number | null = null;
	let startY = 0;

	const travel = $derived(Math.min(1, Math.abs(dragY) / MAX_TRAVEL));
	const canPlay = $derived(!spinning && !blocked);

	function haptic(): void {
		try {
			navigator.vibrate?.(6);
		} catch {
			// Haptics are a bonus, never a requirement.
		}
	}

	function onPointerDown(event: PointerEvent): void {
		if (!canPlay || event.button !== 0) return;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		pointerId = event.pointerId;
		startY = event.clientY;
		dragY = 0;
		intent = null;
		dragging = true;
	}

	function onPointerMove(event: PointerEvent): void {
		if (!dragging || event.pointerId !== pointerId) return;
		const raw = event.clientY - startY;
		dragY = Math.max(-MAX_TRAVEL, Math.min(MAX_TRAVEL, raw));
		const next: Intent | null = dragY <= -THRESHOLD ? 'up' : dragY >= THRESHOLD ? 'down' : null;
		if (next !== intent) {
			intent = next;
			if (next) haptic();
		}
	}

	function onPointerUp(event: PointerEvent): void {
		if (!dragging || event.pointerId !== pointerId) return;
		release(true);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!dragging || event.pointerId !== pointerId) return;
		release(false);
	}

	function release(commit: boolean): void {
		const direction = intent;
		dragging = false;
		pointerId = null;
		dragY = 0;
		intent = null;
		if (commit && direction && !blocked) void game.place(direction);
	}

	function onKeyDown(event: KeyboardEvent): void {
		if (!canPlay) return;
		if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
		event.preventDefault();
		void game.place(event.key === 'ArrowUp' ? 'up' : 'down');
	}

	const statusLabel = $derived(
		game.placing
			? 'LOCKING IN'
			: livePaused
				? 'LIVE PAUSED'
				: waitingForPrice
					? 'SYNCING FEED'
					: 'DRAG UP OR DOWN'
	);

	const catKey = $derived(active?.id ?? 'idle');

	const arcColor = $derived(
		tied
			? 'stroke-flat [filter:drop-shadow(0_0_6px_rgba(255,216,77,0.7))]'
			: losing
				? 'stroke-hot [filter:drop-shadow(0_0_6px_rgba(255,46,136,0.65))]'
				: 'stroke-neon [filter:drop-shadow(0_0_6px_rgba(61,255,192,0.65))]'
	);

	const timerTone = $derived(
		tied
			? 'text-flat'
			: active?.direction === 'up'
				? 'text-neon/85'
				: active?.direction === 'down'
					? 'text-hot/85'
					: 'text-muted-strong'
	);
</script>

<div
	class="stage pointer-events-auto flex flex-col items-center gap-4 motion-safe:animate-cat-in [@media(max-height:720px)]:gap-2"
	aria-label={spinning ? `${active?.direction} round in progress` : 'Place a bet'}
>
	{#if spinning}
		<div
			class="direction inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-display text-[9px] font-bold tracking-[0.22em] {active?.direction ===
			'up'
				? 'border-neon/40 bg-neon/5 text-neon'
				: 'border-hot/40 bg-hot/5 text-hot'}"
		>
			<span class="text-[13px]">{active?.direction === 'up' ? '↑' : '↓'}</span>
			{active?.direction.toUpperCase()}
		</div>
	{/if}

	<div
		class="cat-dial relative grid size-[clamp(178px,14vw,212px)] place-items-center max-sm:size-[178px] [@media(max-height:720px)]:size-[168px]"
		class:dragging
		class:intent-up={intent === 'up'}
		class:intent-down={intent === 'down'}
	>
		<!-- Ambient halo -->
		<div
			class="pointer-events-none absolute inset-[-22px] rounded-full blur-xl transition-[background,opacity] duration-300 {spinning
				? tied
					? 'bg-[radial-gradient(circle,rgba(255,216,77,0.2),transparent_66%)]'
					: losing
						? 'bg-[radial-gradient(circle,rgba(255,46,136,0.22),transparent_66%)]'
						: 'bg-[radial-gradient(circle,rgba(61,255,192,0.2),transparent_66%)]'
				: intent === 'up'
					? 'bg-[radial-gradient(circle,rgba(61,255,192,0.26),transparent_66%)]'
					: intent === 'down'
						? 'bg-[radial-gradient(circle,rgba(255,46,136,0.26),transparent_66%)]'
						: 'bg-[radial-gradient(circle,rgba(34,232,255,0.12),transparent_68%)]'}"
		></div>

		<!-- Timer + tick rings -->
		<svg
			class="timer-ring pointer-events-none absolute inset-0 -rotate-90"
			viewBox="0 0 184 184"
			aria-hidden="true"
		>
			<circle
				class="track fill-none stroke-white/[0.07] [stroke-width:2.5]"
				cx="92"
				cy="92"
				r={ringRadius}
			/>
			<circle
				class="ticks fill-none stroke-white/[0.16] [stroke-width:2] [stroke-dasharray:1.5_7] {spinning
					? 'motion-safe:animate-orbit'
					: ''}"
				cx="92"
				cy="92"
				r={ringRadius + 6}
			/>
			{#if spinning}
				<circle
					class="progress fill-none [stroke-width:4] [stroke-linecap:round] [transition:stroke_0.25s,stroke-dashoffset_0.12s_linear] {arcColor}"
					cx="92"
					cy="92"
					r={ringRadius}
					stroke-dasharray={ringLength}
					stroke-dashoffset={ringOffset}
				/>
			{/if}
		</svg>

		<!-- Direction rail labels -->
		<span
			class="pointer-events-none absolute top-0 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#07050f] px-1.5 py-[1px] font-display text-[8.5px] font-bold tracking-[0.24em] transition-all duration-200 {intent ===
			'up'
				? 'scale-110 bg-[#07110d] text-neon [text-shadow:0_0_12px_rgba(61,255,192,0.8)]'
				: spinning
					? 'opacity-0'
					: 'text-neon/55'}"
		>
			↑ UP
		</span>
		<span
			class="pointer-events-none absolute bottom-0 left-1/2 z-20 -translate-x-1/2 translate-y-1/2 rounded-full bg-[#07050f] px-1.5 py-[1px] font-display text-[8.5px] font-bold tracking-[0.24em] transition-all duration-200 {intent ===
			'down'
				? 'scale-110 bg-[#12070f] text-hot [text-shadow:0_0_12px_rgba(255,46,136,0.8)]'
				: spinning
					? 'opacity-0'
					: 'text-hot/55'}"
		>
			↓ DOWN
		</span>

		<button
			type="button"
			class="cat-pad relative z-10 grid size-[clamp(178px,14vw,212px)] touch-none place-items-center rounded-full border-0 bg-transparent p-0 select-none focus-visible:outline-offset-[10px] max-sm:size-[178px] [@media(max-height:720px)]:size-[168px]"
			aria-label={spinning
				? 'Round in progress'
				: 'Drag up to bet SOL goes up, or drag down to bet SOL goes down. Arrow keys also work.'}
			disabled={!canPlay}
			onpointerdown={onPointerDown}
			onpointermove={onPointerMove}
			onpointerup={onPointerUp}
			onpointercancel={onPointerCancel}
			onlostpointercapture={onPointerCancel}
			onkeydown={onKeyDown}
			ondragstart={(event) => event.preventDefault()}
		>
			<div class="heartbeat">
				<div
					class="bezel relative size-[clamp(150px,12vw,182px)] rounded-full p-[3px] max-sm:size-[150px] [@media(max-height:720px)]:size-[144px] {spinning
						? ''
						: 'motion-safe:animate-orb-breathe'}"
					style:transform={`translateY(${dragY}px) scale(${1 + travel * 0.055})`}
				>
					<div
						class="relative size-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_38%,#201a34,#07050f)] shadow-[inset_0_0_34px_rgba(0,0,0,0.72)]"
					>
						{#key catKey}
							<img
								class="absolute inset-0 size-full object-cover select-none {spinning
									? 'cat-spin'
									: 'cat-idle origin-[50%_82%] brightness-[1.07] motion-safe:animate-cat-breathe'}"
								src={spinning ? '/cat/cat-spin.webp' : '/cat/cat-idle.webp'}
								alt=""
								draggable="false"
								decoding="async"
							/>
						{/key}
						<div
							class="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_120%,rgba(34,232,255,0.14),transparent_58%)]"
						></div>
						<div
							class="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_26px_rgba(0,0,0,0.55),inset_0_2px_10px_rgba(255,255,255,0.08)]"
						></div>
					</div>
				</div>
			</div>
		</button>
	</div>

	<div
		class="flex min-h-[34px] flex-col items-center gap-1 transition-opacity duration-150 {dragging
			? 'opacity-0'
			: 'opacity-100'}"
	>
		{#if spinning}
			<div
				class="timer font-display text-[12px] font-semibold tracking-[0.18em] tabular-nums {timerTone}"
			>
				{tied ? 'FLATLINED' : `${secondsLeft}s`}
			</div>
			{#if delta !== null}
				<div
					class="text-[9px] tracking-[0.2em] tabular-nums {tied
						? 'text-flat/70'
						: losing
							? 'text-hot/70'
							: 'text-neon/70'}"
				>
					{delta > 0 ? '+' : ''}{delta.toFixed(3)}%
				</div>
			{/if}
		{:else}
			<div
				class="font-display text-[10px] font-semibold tracking-[0.22em] {blocked
					? 'text-warn/90'
					: 'text-[#dfe3f7]/80'}"
			>
				{statusLabel}
			</div>
			<div class="text-[8.5px] tracking-[0.2em] text-muted-strong/70">
				{formatSol(config?.stakeLamports ?? 0, 2)} SOL PER ROUND
			</div>
		{/if}
	</div>
</div>

<style>
	.cat-dial:not(.dragging) .cat-pad {
		cursor: grab;
	}

	.cat-dial.dragging .cat-pad {
		cursor: grabbing;
	}

	.cat-pad:disabled {
		cursor: default;
	}

	.cat-spin {
		filter: brightness(1.05) saturate(1.06) contrast(1.04) drop-shadow(0 8px 18px rgb(0 0 0 / 0.45));
	}

	.heartbeat {
		display: grid;
		place-items: center;
		will-change: transform;
		animation: heartbeat 1.9s cubic-bezier(0.4, 0, 0.2, 1) infinite;
	}

	@media (hover: hover) {
		.cat-pad:hover .heartbeat {
			animation-duration: 1.35s;
		}
	}

	.cat-dial.intent-up .heartbeat,
	.cat-dial.intent-down .heartbeat,
	.cat-dial.dragging .heartbeat {
		animation-name: heartbeat-hot;
		animation-duration: 0.95s;
	}

	@keyframes heartbeat {
		0%,
		100% {
			transform: scale(1);
		}
		10% {
			transform: scale(1.055, 1.025);
		}
		18% {
			transform: scale(1.005);
		}
		28% {
			transform: scale(1.095, 1.06);
		}
		44% {
			transform: scale(1);
		}
		58% {
			transform: scale(1.02);
		}
		72% {
			transform: scale(1);
		}
	}

	@keyframes heartbeat-hot {
		0%,
		100% {
			transform: scale(1.02);
		}
		12% {
			transform: scale(1.115, 1.08);
		}
		24% {
			transform: scale(1.03);
		}
		38% {
			transform: scale(1.15, 1.1);
		}
		56% {
			transform: scale(1.04);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.heartbeat {
			animation: none !important;
		}
	}

	.bezel {
		background: conic-gradient(
			from 150deg,
			rgba(34, 232, 255, 0.9),
			rgba(61, 255, 192, 0.45) 22%,
			rgba(164, 92, 255, 0.8) 47%,
			rgba(255, 46, 136, 0.72) 74%,
			rgba(34, 232, 255, 0.9)
		);
		box-shadow:
			0 0 0 1px rgb(255 255 255 / 0.08),
			0 18px 46px rgb(0 0 0 / 0.55),
			0 0 42px rgb(34 232 255 / 0.16);
		transition:
			transform 340ms cubic-bezier(0.22, 1.4, 0.36, 1),
			box-shadow 200ms ease-out,
			background 200ms ease-out;
	}

	.dragging .bezel {
		transition:
			box-shadow 200ms ease-out,
			background 200ms ease-out;
	}

	.dragging .bezel,
	.intent-up .bezel,
	.intent-down .bezel {
		box-shadow:
			0 0 0 1px rgb(255 255 255 / 0.14),
			0 22px 54px rgb(0 0 0 / 0.6),
			0 0 58px rgb(34 232 255 / 0.28);
	}

	.intent-up .bezel {
		background: conic-gradient(
			from 150deg,
			rgba(61, 255, 192, 1),
			rgba(61, 255, 192, 0.65) 45%,
			rgba(34, 232, 255, 0.95)
		);
		box-shadow:
			0 0 0 1px rgb(61 255 192 / 0.3),
			0 22px 54px rgb(0 0 0 / 0.6),
			0 0 64px rgb(61 255 192 / 0.45);
	}

	.intent-down .bezel {
		background: conic-gradient(
			from 150deg,
			rgba(255, 46, 136, 1),
			rgba(255, 46, 136, 0.65) 45%,
			rgba(164, 92, 255, 0.95)
		);
		box-shadow:
			0 0 0 1px rgb(255 46 136 / 0.3),
			0 22px 54px rgb(0 0 0 / 0.6),
			0 0 64px rgb(255 46 136 / 0.45);
	}

	@media (hover: hover) {
		.cat-dial:not(.dragging) .cat-pad:hover .bezel {
			animation: none;
			box-shadow:
				0 0 0 1px rgb(255 255 255 / 0.16),
				0 22px 54px rgb(0 0 0 / 0.6),
				0 0 62px rgb(34 232 255 / 0.32);
		}
	}
</style>
