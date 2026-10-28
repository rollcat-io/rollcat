<script lang="ts">
	import { calcNetLamports, formatSol } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game } = useGameContext();
	const result = $derived(game.lastResult);

	const net = $derived(
		result ? calcNetLamports(result.status, result.payoutLamports, result.debitLamports) : 0
	);
	const title = $derived(
		result
			? result.status === 'void'
				? 'VOID'
				: result.status === 'won'
					? result.direction === 'up'
						? 'PUMPED'
						: 'DUMPED'
					: 'REKT'
			: ''
	);
	const tone = $derived(
		result?.status === 'won' ? 'win' : result?.status === 'lost' ? 'lose' : 'flat'
	);
</script>

{#if result}
	{#key result.at}
		<div class="screen-flash {tone}"></div>
		<div class="wrap {tone}" aria-live="polite">
			<div class="card">
				<div class="title">{title}</div>
				<div class="amount">
					{#if result.status === 'void'}
						REFUNDED {formatSol(result.debitLamports)} SOL
					{:else}
						{net > 0 ? '+' : net < 0 ? '−' : ''}{formatSol(Math.abs(net))} SOL
					{/if}
				</div>
			</div>
		</div>
	{/key}
{/if}

<style>
	.wrap {
		position: absolute;
		top: 33%;
		left: 50%;
		transform: translate(-50%, -50%);
		z-index: 24;
		pointer-events: none;
		text-align: center;
	}
	.screen-flash {
		position: fixed;
		inset: 0;
		z-index: 23;
		pointer-events: none;
		animation: screen-flash 0.7s ease-out both;
	}
	.screen-flash.win {
		background: radial-gradient(ellipse at 50% 55%, rgba(61, 255, 192, 0.16), transparent 60%);
	}
	.screen-flash.lose {
		background: radial-gradient(ellipse at 50% 55%, rgba(255, 46, 136, 0.14), transparent 60%);
	}
	.card {
		animation: result-in 0.42s cubic-bezier(0.2, 1.4, 0.3, 1) both;
		text-shadow: 0 0 40px rgba(0, 0, 0, 0.9);
	}
	.title {
		font-family: var(--font-display);
		font-size: clamp(38px, 8vw, 74px);
		font-weight: 900;
		letter-spacing: 0.08em;
		line-height: 1;
	}
	.win .title {
		color: #c8ffef;
		text-shadow:
			0 0 20px rgba(61, 255, 192, 0.8),
			0 0 80px rgba(61, 255, 192, 0.45);
	}
	.lose .title {
		color: #ffd1e5;
		text-shadow:
			0 0 20px rgba(255, 46, 136, 0.8),
			0 0 80px rgba(255, 46, 136, 0.4);
	}
	.flat .title {
		color: #d8d9ef;
		text-shadow: 0 0 40px rgba(164, 92, 255, 0.4);
	}
	.amount {
		margin-top: 6px;
		font-family: var(--font-display);
		font-variant-numeric: tabular-nums;
		font-size: clamp(14px, 2vw, 19px);
		font-weight: 700;
		letter-spacing: 0.14em;
		color: rgba(235, 240, 255, 0.78);
	}
	.win .amount {
		color: var(--neon);
	}
	.lose .amount {
		color: var(--hot);
	}
	@keyframes result-in {
		0% {
			opacity: 0;
			transform: scale(0.72) translateY(12px);
			filter: blur(8px);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
			filter: blur(0);
		}
	}
	@keyframes screen-flash {
		0% {
			opacity: 0;
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	@media (max-width: 640px) {
		.wrap {
			top: 30%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card {
			animation: none;
		}
		.screen-flash {
			display: none;
		}
	}
</style>
