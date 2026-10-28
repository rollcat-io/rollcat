<script lang="ts">
	import { formatSol } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { auth, game, market } = useGameContext();

	const config = $derived(game.config);
	const active = $derived(game.active);
	const betting = $derived(game.mode !== null);
	const ringRadius = 83;
	const ringLength = 2 * Math.PI * ringRadius;

	const winning = $derived(game.isWinning && !game.isTied);
	const losing = $derived(!game.isWinning && !game.isTied);
	const ringOffset = $derived(ringLength * game.roundProgress);
	const secondsLeft = $derived((game.remainingMs / 1000).toFixed(game.remainingMs < 3000 ? 1 : 0));
	const livePaused = $derived(game.mode === 'live' && !config?.playEnabled);
	const waitingForPrice = $derived(market.price === null);
</script>

<div class="dock">
	{#if !betting}
		<div class="selector">
			<button type="button" class="choice demo" onclick={() => game.setMode('demo')}>
				<span class="choice-label">DEMO</span>
				<span class="choice-note">10 SOL ON THE HOUSE</span>
			</button>
			<button type="button" class="choice login" onclick={() => auth.openModal()}>
				<span class="choice-label">LOG IN</span>
				<span class="choice-note">PLAY FOR SOL</span>
			</button>
		</div>
	{:else if active}
		<div class="stage" aria-label={`${active.direction} round in progress`}>
			<div
				class="direction"
				class:up={active.direction === 'up'}
				class:down={active.direction === 'down'}
			>
				<span class="arrow">{active.direction === 'up' ? '↑' : '↓'}</span>
				{active.direction.toUpperCase()}
			</div>

			<div class="avatar-wrap" class:winning class:losing>
				<svg class="timer-ring" viewBox="0 0 180 180" aria-hidden="true">
					<circle class="track" cx="90" cy="90" r={ringRadius} />
					<circle
						class="progress"
						cx="90"
						cy="90"
						r={ringRadius}
						stroke-dasharray={ringLength}
						stroke-dashoffset={ringOffset}
					/>
				</svg>
				<div class="avatar">
					<img
						class="face neutral"
						class:show={game.isTied}
						src="/faces/face-neutral.webp"
						alt=""
						draggable="false"
					/>
					<img
						class="face win"
						class:show={winning}
						src={active.winFace}
						alt=""
						draggable="false"
					/>
					<img
						class="face lose"
						class:show={losing}
						src={active.loseFace}
						alt=""
						draggable="false"
					/>
				</div>
			</div>
			<div
				class="timer"
				class:up={active.direction === 'up'}
				class:down={active.direction === 'down'}
			>
				{secondsLeft}s
			</div>
		</div>
	{:else}
		<div class="actions">
			<button
				type="button"
				class="bet up"
				onclick={() => game.place('up')}
				disabled={game.placing || livePaused || waitingForPrice}
			>
				<span class="bet-arrow">↑</span>
				<span class="bet-label">{game.placing ? 'LOCKING' : 'UP'}</span>
				<span class="bet-stake">{formatSol(config?.stakeLamports ?? 0, 2)} SOL</span>
			</button>
			<button
				type="button"
				class="bet down"
				onclick={() => game.place('down')}
				disabled={game.placing || livePaused || waitingForPrice}
			>
				<span class="bet-arrow">↓</span>
				<span class="bet-label">{game.placing ? 'LOCKING' : 'DOWN'}</span>
				<span class="bet-stake">{formatSol(config?.stakeLamports ?? 0, 2)} SOL</span>
			</button>
		</div>
		<div class="footnote">
			{#if livePaused}
				<span class="paused">{game.liveDisabledMessage}</span>
			{:else if waitingForPrice}
				<span>SYNCING PRICE FEED</span>
			{:else}
				<span>{game.mode === 'demo' ? 'DEMO' : 'LIVE'}</span>
				<span class="sep">·</span>
				<span
					>{config ? (config.feeBps / 100).toFixed(config.feeBps % 100 === 0 ? 0 : 1) : '1'}% FEE</span
				>
			{/if}
		</div>
	{/if}
</div>

<style>
	.dock {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 25;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 9px;
		padding: 20px 16px calc(18px + env(safe-area-inset-bottom, 0px));
		background: linear-gradient(
			0deg,
			rgba(5, 3, 12, 0.96) 0%,
			rgba(5, 3, 12, 0.72) 55%,
			transparent 100%
		);
		pointer-events: none;
	}
	.dock > * {
		pointer-events: auto;
	}
	.selector {
		display: flex;
		gap: 12px;
		width: min(620px, 100%);
	}
	.choice {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		padding: 15px 18px;
		border-radius: 14px;
		border: 1px solid rgba(255, 255, 255, 0.13);
		background: rgba(8, 5, 20, 0.72);
		cursor: pointer;
		transition:
			transform 0.18s,
			border-color 0.18s,
			box-shadow 0.18s;
	}
	.choice:hover {
		transform: translateY(-2px);
	}
	.choice.demo {
		border-color: rgba(34, 232, 255, 0.32);
		box-shadow: inset 0 0 30px rgba(34, 232, 255, 0.05);
	}
	.choice.demo:hover {
		border-color: rgba(34, 232, 255, 0.65);
		box-shadow: 0 0 30px rgba(34, 232, 255, 0.12);
	}
	.choice.login {
		border-color: rgba(61, 255, 192, 0.32);
		box-shadow: inset 0 0 30px rgba(61, 255, 192, 0.05);
	}
	.choice.login:hover {
		border-color: rgba(61, 255, 192, 0.65);
		box-shadow: 0 0 30px rgba(61, 255, 192, 0.12);
	}
	.choice-label {
		font-family: var(--font-display);
		font-size: 19px;
		font-weight: 800;
		letter-spacing: 0.2em;
		color: #f2f5ff;
	}
	.choice-note {
		font-size: 8px;
		letter-spacing: 0.22em;
		color: var(--muted);
	}
	.actions {
		display: flex;
		gap: clamp(10px, 2.5vw, 26px);
		width: min(680px, 100%);
	}
	.bet {
		--accent: var(--neon);
		--accent-rgb: 61, 255, 192;
		position: relative;
		flex: 1;
		height: 92px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		border: 1px solid rgba(var(--accent-rgb), 0.55);
		border-radius: 18px;
		background:
			linear-gradient(135deg, rgba(var(--accent-rgb), 0.2), rgba(var(--accent-rgb), 0.03) 62%),
			rgba(6, 3, 15, 0.82);
		box-shadow:
			inset 0 0 40px rgba(var(--accent-rgb), 0.08),
			0 0 0 1px rgba(255, 255, 255, 0.02),
			0 10px 40px rgba(0, 0, 0, 0.45);
		color: #f4fff9;
		cursor: pointer;
		transition:
			transform 0.14s,
			box-shadow 0.2s,
			border-color 0.2s,
			opacity 0.2s;
		clip-path: polygon(
			22px 0,
			100% 0,
			100% calc(100% - 22px),
			calc(100% - 22px) 100%,
			0 100%,
			0 22px
		);
	}
	.bet.down {
		--accent: var(--hot);
		--accent-rgb: 255, 46, 136;
	}
	.bet::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.06), transparent 40%);
		pointer-events: none;
	}
	.bet:hover:not(:disabled) {
		transform: translateY(-3px);
		border-color: var(--accent);
		box-shadow:
			inset 0 0 50px rgba(var(--accent-rgb), 0.14),
			0 0 40px rgba(var(--accent-rgb), 0.22),
			0 14px 50px rgba(0, 0, 0, 0.5);
	}
	.bet:active:not(:disabled) {
		transform: translateY(0) scale(0.985);
	}
	.bet:disabled {
		opacity: 0.42;
		cursor: not-allowed;
	}
	.bet-arrow {
		font-family: var(--font-display);
		font-size: 31px;
		line-height: 1;
		color: var(--accent);
		text-shadow: 0 0 18px rgba(var(--accent-rgb), 0.55);
	}
	.bet-label {
		font-family: var(--font-display);
		font-size: clamp(22px, 3.2vw, 29px);
		font-weight: 800;
		letter-spacing: 0.16em;
		color: #f7fff9;
	}
	.bet-stake {
		position: absolute;
		bottom: 9px;
		right: 18px;
		font-size: 8px;
		letter-spacing: 0.18em;
		color: rgba(255, 255, 255, 0.45);
	}
	.footnote {
		display: flex;
		align-items: center;
		gap: 7px;
		font-size: 8px;
		letter-spacing: 0.22em;
		color: rgba(220, 225, 255, 0.35);
		text-align: center;
		min-height: 12px;
	}
	.footnote .sep {
		opacity: 0.4;
	}
	.paused {
		color: #ffb347;
	}
	.stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		min-height: 206px;
		justify-content: flex-end;
	}
	.direction {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px;
		border-radius: 999px;
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.22em;
		border: 1px solid rgba(61, 255, 192, 0.4);
		color: var(--neon);
		background: rgba(61, 255, 192, 0.06);
		margin-bottom: 2px;
	}
	.direction.down {
		border-color: rgba(255, 46, 136, 0.42);
		color: var(--hot);
		background: rgba(255, 46, 136, 0.06);
	}
	.arrow {
		font-size: 13px;
	}
	.avatar-wrap {
		position: relative;
		width: 168px;
		height: 168px;
		display: grid;
		place-items: center;
		transition: transform 0.25s ease-out;
	}
	.avatar-wrap.winning {
		animation: bob 1.6s ease-in-out infinite;
	}
	.avatar-wrap.losing {
		animation: shiver 0.4s ease-in-out infinite;
	}
	@keyframes bob {
		50% {
			transform: translateY(-5px);
		}
	}
	@keyframes shiver {
		25% {
			transform: translateX(-2px) rotate(-1deg);
		}
		75% {
			transform: translateX(2px) rotate(1deg);
		}
	}
	.timer-ring {
		position: absolute;
		inset: 0;
		transform: rotate(-90deg);
		box-shadow: none;
	}
	.track {
		fill: none;
		stroke: rgba(255, 255, 255, 0.08);
		stroke-width: 3;
	}
	.progress {
		fill: none;
		stroke: var(--neon);
		stroke-width: 3;
		stroke-linecap: round;
		filter: drop-shadow(0 0 6px rgba(61, 255, 192, 0.65));
		transition:
			stroke 0.25s,
			stroke-dashoffset 0.12s linear;
	}
	.winning .progress {
		stroke: var(--neon);
	}
	.losing .progress {
		stroke: var(--hot);
		filter: drop-shadow(0 0 6px rgba(255, 46, 136, 0.65));
	}
	.avatar {
		position: relative;
		width: 138px;
		height: 138px;
		border-radius: 999px;
		overflow: hidden;
		background: radial-gradient(circle at 50% 40%, #17132a, #080610);
		box-shadow:
			0 0 0 1px rgba(255, 255, 255, 0.12),
			0 0 40px rgba(34, 232, 255, 0.12),
			0 16px 40px rgba(0, 0, 0, 0.55);
	}
	.face {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
		transition: opacity 0.22s ease;
		user-select: none;
	}
	.face.show {
		opacity: 1;
	}
	.timer {
		font-family: var(--font-display);
		font-variant-numeric: tabular-nums;
		font-size: 11px;
		letter-spacing: 0.16em;
		color: var(--muted-strong);
	}
	.timer.up {
		color: rgba(61, 255, 192, 0.8);
	}
	.timer.down {
		color: rgba(255, 46, 136, 0.8);
	}
	@media (max-width: 640px) {
		.dock {
			padding: 16px 10px calc(12px + env(safe-area-inset-bottom, 0px));
		}
		.bet {
			height: 78px;
			gap: 8px;
			border-radius: 15px;
		}
		.bet-label {
			font-size: 20px;
		}
		.bet-arrow {
			font-size: 26px;
		}
		.choice {
			padding: 12px 10px;
		}
		.choice-label {
			font-size: 16px;
		}
		.selector {
			gap: 9px;
		}
		.stage {
			min-height: 192px;
		}
		.avatar-wrap {
			width: 154px;
			height: 154px;
		}
		.avatar {
			width: 126px;
			height: 126px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.avatar-wrap.winning,
		.avatar-wrap.losing {
			animation: none;
		}
	}
</style>
