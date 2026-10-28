<script lang="ts">
	import { formatSignedSol, shortWallet } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game } = useGameContext();

	const winners = $derived(game.leaderboard.winners.slice(0, 4));
	const losers = $derived(game.leaderboard.losers.slice(0, 4));
</script>

<aside class="board" aria-label="Leaderboard">
	<div class="title">LEADERBOARD</div>

	<div class="section">
		<div class="heading win">WINNERS</div>
		{#if winners.length}
			{#each winners as entry, index (entry.wallet)}
				<div class="row">
					<span class="rank">{index + 1}</span>
					<span class="wallet">{shortWallet(entry.wallet, 3, 3)}</span>
					<span class="net win">{formatSignedSol(entry.netLamports, 3)}</span>
				</div>
			{/each}
		{:else}
			<div class="empty">—</div>
		{/if}
	</div>

	<div class="section">
		<div class="heading lose">LOSERS</div>
		{#if losers.length}
			{#each losers as entry, index (entry.wallet)}
				<div class="row">
					<span class="rank">{index + 1}</span>
					<span class="wallet">{shortWallet(entry.wallet, 3, 3)}</span>
					<span class="net lose">{formatSignedSol(entry.netLamports, 3)}</span>
				</div>
			{/each}
		{:else}
			<div class="empty">—</div>
		{/if}
	</div>
</aside>

<style>
	.board {
		position: absolute;
		top: calc(78px + env(safe-area-inset-top, 0px));
		left: 16px;
		z-index: 18;
		width: 176px;
		padding: 10px 11px 9px;
		border-radius: 12px;
		border: 1px solid rgba(255, 255, 255, 0.07);
		background: linear-gradient(160deg, rgba(9, 6, 22, 0.72), rgba(5, 3, 12, 0.5));
		backdrop-filter: blur(8px);
		pointer-events: none;
		box-shadow: inset 0 0 30px rgba(34, 232, 255, 0.03);
	}
	.title {
		font-family: var(--font-display);
		font-size: 8px;
		font-weight: 700;
		letter-spacing: 0.26em;
		color: var(--muted);
		margin-bottom: 8px;
	}
	.section + .section {
		margin-top: 8px;
		padding-top: 7px;
		border-top: 1px solid rgba(255, 255, 255, 0.06);
	}
	.heading {
		font-size: 8px;
		font-weight: 700;
		letter-spacing: 0.2em;
		margin-bottom: 4px;
	}
	.heading.win {
		color: rgba(61, 255, 192, 0.72);
	}
	.heading.lose {
		color: rgba(255, 46, 136, 0.72);
	}
	.row {
		display: grid;
		grid-template-columns: 10px 1fr auto;
		gap: 5px;
		align-items: baseline;
		font-size: 9px;
		line-height: 1.7;
		color: #c8cbe4;
	}
	.rank {
		color: rgba(255, 255, 255, 0.25);
		font-variant-numeric: tabular-nums;
	}
	.wallet {
		font-family: var(--font-display);
		letter-spacing: 0.02em;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.net {
		font-variant-numeric: tabular-nums;
		font-size: 8.5px;
	}
	.net.win {
		color: var(--neon);
	}
	.net.lose {
		color: var(--hot);
	}
	.empty {
		font-size: 9px;
		color: rgba(255, 255, 255, 0.2);
		padding-left: 2px;
	}
	@media (max-width: 760px) {
		.board {
			top: calc(122px + env(safe-area-inset-top, 0px));
			left: 10px;
			width: 144px;
			padding: 8px 9px 7px;
		}
		.row {
			font-size: 8px;
		}
		.net {
			font-size: 7.5px;
		}
	}
</style>
