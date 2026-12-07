<script lang="ts">
	import type { Direction } from '#lib/game/types';
	import { useGameContext } from '#lib/game/context';
	import BalanceBubble from './cat/BalanceBubble.svelte';
	import CatDial from './cat/CatDial.svelte';

	const { auth, game, market } = useGameContext();

	const active = $derived(game.active);
	const config = $derived(game.config);
	const mode = $derived(game.mode);
	const balance = $derived(game.balanceUnits);
	const decimals = $derived(config?.decimals ?? 9);
	const tied = $derived(Boolean(active) && game.isTied);
	const losing = $derived(Boolean(active) && !tied && !game.isWinning);
	const livePaused = $derived(mode === 'live' && !config?.playEnabled);
	const waitingForPrice = $derived(market.price === null);
	const roaming = $derived(game.catRoaming);
	const signIn = $derived(!game.demoOnly && auth.session === null);
	const broke = $derived(
		mode === 'live' && !signIn && config !== null && balance < config.stakeAmount
	);
	const blocked = $derived(game.placing || livePaused || waitingForPrice || roaming);
	const spinning = $derived(active !== null);
	let dragging = $state(false);

	// Roaming-cat easter egg: the dial tears loose and dodges the cursor.
	const ROAM_EDGE = 14;
	const ROAM_TOP_INSET = 112;
	const ROAM_BOTTOM_INSET = 76;
	const ROAM_RADIUS = 172;
	const ROAM_COLUMNS = [0.14, 0.32, 0.5, 0.68, 0.86];
	const ROAM_ROWS = [0.2, 0.4, 0.6, 0.78];
	let stageEl: HTMLDivElement | undefined = $state();
	let roamPos = $state({ x: 0, y: 0 });
	let roamReady = $state(false);

	const ringRadius = 90;
	const ringLength = 2 * Math.PI * ringRadius;
	const ringOffset = $derived(ringLength * game.roundProgress);
	const secondsLeft = $derived((game.remainingMs / 1000).toFixed(game.remainingMs < 3000 ? 1 : 0));

	const statusLabel = $derived(
		signIn
			? null
			: game.placing
				? 'STARTING ROUND'
				: livePaused
					? 'LIVE PAUSED'
					: waitingForPrice
						? 'SYNCING FEED'
						: null
	);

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

	function place(direction: Direction): void {
		void game.place(direction);
	}

	function openSignIn(): void {
		auth.openModal();
	}

	function openDeposit(): void {
		game.openDeposit();
	}

	function clamp(value: number, min: number, max: number): number {
		return Math.min(max, Math.max(min, value));
	}

	function roamLimits(): { w: number; h: number; minY: number; maxX: number; maxY: number } {
		const w = stageEl?.offsetWidth ?? 210;
		const h = stageEl?.offsetHeight ?? 240;
		const maxX = Math.max(ROAM_EDGE, window.innerWidth - w - ROAM_EDGE);
		const maxY = Math.max(ROAM_EDGE, window.innerHeight - h - ROAM_BOTTOM_INSET);
		return { w, h, minY: Math.min(ROAM_TOP_INSET, maxY), maxX, maxY };
	}

	function roamSpots(): { x: number; y: number }[] {
		const { w, h, minY, maxX, maxY } = roamLimits();
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const spots: { x: number; y: number }[] = [];
		for (const column of ROAM_COLUMNS) {
			for (const row of ROAM_ROWS) {
				spots.push({
					x: clamp(vw * column - w / 2, ROAM_EDGE, maxX),
					y: clamp(vh * row - h / 2, minY, maxY)
				});
			}
		}
		return spots;
	}

	function placeRoam(): void {
		const { w, minY, maxX, maxY } = roamLimits();
		roamPos = {
			x: clamp(window.innerWidth * 0.62 - w / 2, ROAM_EDGE, maxX),
			y: clamp(window.innerHeight * 0.34, minY, maxY)
		};
		roamReady = true;
	}

	/** Hops to the candidate farthest from the cursor when it gets too close. */
	function dodge(pointerX: number, pointerY: number): void {
		if (!roaming || !roamReady) return;
		const { w, h } = roamLimits();
		const centerX = roamPos.x + w / 2;
		const centerY = roamPos.y + h / 2;
		if (Math.hypot(centerX - pointerX, centerY - pointerY) > ROAM_RADIUS) return;

		const ranked = roamSpots()
			.map((spot) => ({
				spot,
				away: Math.hypot(spot.x + w / 2 - pointerX, spot.y + h / 2 - pointerY),
				moved: Math.hypot(spot.x - roamPos.x, spot.y - roamPos.y)
			}))
			.sort((a, b) => b.away - a.away);

		const escaped = ranked.filter((entry) => entry.moved > 52);
		const pool = (escaped.length > 0 ? escaped : ranked).slice(0, 3);
		const pick = pool[Math.floor(Math.random() * pool.length)] ?? ranked[0];
		if (pick) roamPos = pick.spot;
	}

	function onRoamPointerMove(event: PointerEvent): void {
		dodge(event.clientX, event.clientY);
	}

	function onRoamPointerDown(event: PointerEvent): void {
		dodge(event.clientX, event.clientY);
	}

	function onRoamResize(): void {
		if (!roamReady) return;
		const { minY, maxX, maxY } = roamLimits();
		roamPos = { x: clamp(roamPos.x, ROAM_EDGE, maxX), y: clamp(roamPos.y, minY, maxY) };
	}

	$effect(() => {
		if (!game.catRoaming) {
			roamReady = false;
			return;
		}
		const frame = requestAnimationFrame(() => placeRoam());
		window.addEventListener('pointermove', onRoamPointerMove);
		window.addEventListener('pointerdown', onRoamPointerDown, true);
		window.addEventListener('resize', onRoamResize);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('pointermove', onRoamPointerMove);
			window.removeEventListener('pointerdown', onRoamPointerDown, true);
			window.removeEventListener('resize', onRoamResize);
		};
	});
</script>

<div
	bind:this={stageEl}
	class="stage pointer-events-auto relative flex flex-col items-center gap-4 [@media(max-height:720px)]:gap-2 {roaming
		? ''
		: 'motion-safe:animate-cat-in'}"
	class:cat-roaming={roaming && roamReady}
	style:left={roaming && roamReady ? `${roamPos.x}px` : undefined}
	style:top={roaming && roamReady ? `${roamPos.y}px` : undefined}
	aria-label={signIn
		? 'Sign in to play'
		: roaming
			? 'The cat is dodging you and says stop it bro'
			: broke
				? 'Broke, add money bro. Tap to deposit'
				: spinning
					? `${active?.direction} round in progress`
					: 'Place a bet'}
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

	<div class="relative">
		<CatDial
			{active}
			{spinning}
			{tied}
			{losing}
			{blocked}
			{signIn}
			{broke}
			{arcColor}
			{ringRadius}
			{ringLength}
			{ringOffset}
			onPlace={place}
			onSignIn={openSignIn}
			onDeposit={openDeposit}
			onDragChange={(value) => (dragging = value)}
		/>
		<!-- The bubble is the cat's voice: a taunt while roaming, a sign-in or deposit nudge when needed. -->
		<div
			class="pointer-events-none absolute z-10 {roaming
				? 'bottom-[calc(50%+30%)] left-1/2 -translate-x-1/2'
				: broke
					? 'bottom-[calc(50%+42%)] left-[46%] sm:bottom-[calc(50%+25%)] sm:left-[calc(50%+42%)]'
					: 'bottom-[calc(50%+25%)] left-[calc(50%+42%)]'}"
		>
			{#if roaming}
				<div class="roam-bubble">stop it bro</div>
			{:else if signIn}
				<BalanceBubble {balance} {decimals} live message="sign in bro" onactivate={openSignIn} />
			{:else if broke}
				<BalanceBubble
					{balance}
					{decimals}
					live
					hint="broke, add money bro"
					onactivate={openDeposit}
				/>
			{:else}
				<BalanceBubble {balance} {decimals} live={mode === 'live'} />
			{/if}
		</div>
	</div>

	<div
		class="absolute top-full left-1/2 mt-1 flex -translate-x-1/2 flex-col items-center gap-1 whitespace-nowrap transition-opacity duration-150 {dragging
			? 'opacity-0'
			: 'opacity-100'}"
	>
		{#if spinning}
			<div
				class="timer font-display text-[12px] leading-none font-semibold tracking-[0.18em] tabular-nums {timerTone}"
			>
				{tied ? 'FLATLINED' : `${secondsLeft}s`}
			</div>
		{:else if statusLabel}
			<div
				class="font-display text-[10px] font-semibold tracking-[0.22em] {blocked
					? 'text-warn/90'
					: 'text-[#dfe3f7]/80'}"
			>
				{statusLabel}
			</div>
		{/if}
	</div>
</div>

<style>
	.cat-roaming {
		position: fixed;
		z-index: 120;
		margin: 0;
		transition:
			left 240ms cubic-bezier(0.22, 1.3, 0.36, 1),
			top 240ms cubic-bezier(0.22, 1.3, 0.36, 1);
		will-change: left, top;
	}

	.roam-bubble {
		position: relative;
		padding: 8px 14px;
		border: 1px solid rgba(255, 46, 136, 0.55);
		border-radius: 12px;
		background: rgba(8, 5, 20, 0.94);
		color: #ffe4ee;
		font-family: var(--font-display);
		font-size: 13px;
		font-weight: 800;
		letter-spacing: 0.06em;
		white-space: nowrap;
		box-shadow:
			0 8px 24px rgba(0, 0, 0, 0.5),
			0 0 22px rgba(255, 46, 136, 0.22);
		animation: roam-bubble-in 260ms cubic-bezier(0.2, 1.5, 0.35, 1) both;
	}

	.roam-bubble::after {
		content: '';
		position: absolute;
		top: 100%;
		left: 50%;
		width: 11px;
		height: 11px;
		border-right: 1px solid rgba(255, 46, 136, 0.55);
		border-bottom: 1px solid rgba(255, 46, 136, 0.55);
		background: #080514;
		transform: translate(-50%, -55%) rotate(45deg);
	}

	@keyframes roam-bubble-in {
		from {
			opacity: 0;
			transform: translateY(8px) scale(0.85);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.cat-roaming {
			transition: none;
		}

		.roam-bubble {
			animation: none;
		}
	}
</style>
