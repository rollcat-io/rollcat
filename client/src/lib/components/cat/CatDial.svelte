<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { ActiveBet } from '#lib/game/bet';
	import CatBackdrop from './CatBackdrop.svelte';
	import CatFace from './CatFace.svelte';
	import CatRing from './CatRing.svelte';
	import './cat-dial.css';
	import './cat-animations.css';

	type Intent = 'up' | 'down';

	let {
		active,
		spinning,
		tied,
		losing,
		blocked,
		signIn = false,
		broke = false,
		arcColor,
		ringRadius,
		ringLength,
		ringOffset,
		onPlace,
		onDragChange,
		onSignIn,
		onDeposit
	}: {
		active: ActiveBet | null;
		spinning: boolean;
		tied: boolean;
		losing: boolean;
		blocked: boolean;
		/** Turns the whole dial into a sign-in trigger instead of a bet pad. */
		signIn?: boolean;
		/** Turns the whole dial into a deposit trigger when the balance is too low. */
		broke?: boolean;
		arcColor: string;
		ringRadius: number;
		ringLength: number;
		ringOffset: number;
		onPlace: (direction: Intent) => void;
		onDragChange?: (dragging: boolean) => void;
		onSignIn?: () => void;
		onDeposit?: () => void;
	} = $props();

	const THRESHOLD = 32;
	const MAX_TRAVEL = 48;
	const HOLD_HINT_MS = 500;
	const GUIDE_LINGER_MS = 1600;
	const GUIDE_MOVE_TOLERANCE = 10;

	let dragging = $state(false);
	let dragY = $state(0);
	let intent = $state<Intent | null>(null);
	let guide = $state(false);
	let pointerId: number | null = null;
	let startY = 0;
	let guideTimer: ReturnType<typeof setTimeout> | null = null;

	const travel = $derived(Math.min(1, Math.abs(dragY) / MAX_TRAVEL));
	const canPlay = $derived(!spinning && !blocked && !signIn && !broke);
	const canSignIn = $derived(signIn && !spinning);
	const canDeposit = $derived(broke);
	const interactive = $derived(canPlay || canSignIn || canDeposit);
	const showGuide = $derived(guide && canPlay);
	const guideBob = $derived(showGuide && Math.abs(dragY) <= GUIDE_MOVE_TOLERANCE);

	// A round starting (or the feed going away) should clear a lingering guide.
	$effect(() => {
		if (!canPlay && guide) {
			guide = false;
			clearGuideTimer();
		}
	});

	onDestroy(clearGuideTimer);

	function clearGuideTimer(): void {
		if (guideTimer) clearTimeout(guideTimer);
		guideTimer = null;
	}

	function haptic(): void {
		try {
			navigator.vibrate?.(6);
		} catch {
			// Haptics are a bonus, never a requirement.
		}
	}

	function onClick(): void {
		if (signIn) {
			onSignIn?.();
			return;
		}
		if (broke) onDeposit?.();
	}

	function onPointerDown(event: PointerEvent): void {
		if (!canPlay || event.button !== 0) return;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		clearGuideTimer();
		guide = false;
		pointerId = event.pointerId;
		startY = event.clientY;
		dragY = 0;
		intent = null;
		dragging = true;
		onDragChange?.(true);
		// Holding still without swiping eventually reveals the guide.
		guideTimer = setTimeout(() => {
			guideTimer = null;
			if (dragging) guide = true;
		}, HOLD_HINT_MS);
	}

	function onPointerMove(event: PointerEvent): void {
		if (!dragging || event.pointerId !== pointerId) return;
		const raw = event.clientY - startY;
		// A real swipe cancels the hold hint so experienced players never see it.
		if (!guide && Math.abs(raw) > GUIDE_MOVE_TOLERANCE) clearGuideTimer();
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
		clearGuideTimer();
		dragging = false;
		onDragChange?.(false);
		pointerId = null;
		dragY = 0;
		intent = null;
		if (commit && direction && !blocked) {
			guide = false;
			onPlace(direction);
		} else if (commit) {
			// A tap (or a drag with no direction) shows the guide briefly.
			guide = true;
			guideTimer = setTimeout(() => {
				guide = false;
				guideTimer = null;
			}, GUIDE_LINGER_MS);
		} else {
			guide = false;
		}
	}

	function onKeyDown(event: KeyboardEvent): void {
		if (!canPlay) return;
		if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
		event.preventDefault();
		clearGuideTimer();
		guide = false;
		onPlace(event.key === 'ArrowUp' ? 'up' : 'down');
	}
</script>

<div
	class="cat-dial relative grid size-[clamp(178px,14vw,212px)] place-items-center max-sm:size-44.5 [@media(max-height:720px)]:size-42"
	class:dragging
	class:guide={showGuide}
	class:sign-in={signIn}
	class:broke
	class:intent-up={intent === 'up'}
	class:intent-down={intent === 'down'}
>
	<CatBackdrop {spinning} {tied} {losing} {intent} />

	<div class="swipe-arrows" aria-hidden="true">
		<span class="swipe-arrow swipe-arrow-up">
			<span class="swipe-arrow-shape"></span>
			<span class="swipe-arrow-shape swipe-arrow-trail"></span>
		</span>
		<span class="swipe-arrow swipe-arrow-down">
			<span class="swipe-arrow-shape"></span>
			<span class="swipe-arrow-shape swipe-arrow-trail"></span>
		</span>
	</div>

	<CatRing {spinning} {arcColor} {ringRadius} {ringLength} {ringOffset} />

	<button
		type="button"
		class="cat-pad relative z-10 grid size-[clamp(178px,14vw,212px)] touch-none place-items-center rounded-full border-0 bg-transparent p-0 select-none focus-visible:outline-offset-10 max-sm:size-44.5 [@media(max-height:720px)]:size-42"
		aria-label={signIn
			? 'Sign in to play'
			: broke
				? 'Broke, add money bro. Open deposit.'
				: spinning
					? 'Round in progress'
					: 'Tap to see the swipe directions, then drag up to bet SOL goes up, or drag down to bet SOL goes down. Arrow keys also work.'}
		disabled={!interactive}
		onclick={onClick}
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerCancel}
		onlostpointercapture={onPointerCancel}
		onkeydown={onKeyDown}
		ondragstart={(event) => event.preventDefault()}
	>
		<CatFace {spinning} catKey={active?.id ?? 'idle'} {dragY} {travel} {guideBob} />
	</button>
</div>
