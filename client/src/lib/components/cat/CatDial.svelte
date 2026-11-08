<script lang="ts">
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
		arcColor,
		ringRadius,
		ringLength,
		ringOffset,
		onPlace,
		onDragChange
	}: {
		active: ActiveBet | null;
		spinning: boolean;
		tied: boolean;
		losing: boolean;
		blocked: boolean;
		arcColor: string;
		ringRadius: number;
		ringLength: number;
		ringOffset: number;
		onPlace: (direction: Intent) => void;
		onDragChange?: (dragging: boolean) => void;
	} = $props();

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
		onDragChange?.(true);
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
		onDragChange?.(false);
		pointerId = null;
		dragY = 0;
		intent = null;
		if (commit && direction && !blocked) onPlace(direction);
	}

	function onKeyDown(event: KeyboardEvent): void {
		if (!canPlay) return;
		if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
		event.preventDefault();
		onPlace(event.key === 'ArrowUp' ? 'up' : 'down');
	}
</script>

<div
	class="cat-dial relative grid size-[clamp(178px,14vw,212px)] place-items-center max-sm:size-44.5 [@media(max-height:720px)]:size-42"
	class:dragging
	class:intent-up={intent === 'up'}
	class:intent-down={intent === 'down'}
>
	<CatBackdrop {spinning} {tied} {losing} {intent} />

	<CatRing {spinning} {arcColor} {ringRadius} {ringLength} {ringOffset} />

	<button
		type="button"
		class="cat-pad relative z-10 grid size-[clamp(178px,14vw,212px)] touch-none place-items-center rounded-full border-0 bg-transparent p-0 select-none focus-visible:outline-offset-10 max-sm:size-44.5 [@media(max-height:720px)]:size-42"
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
		<CatFace {spinning} catKey={active?.id ?? 'idle'} {dragY} {travel} />
	</button>
</div>
