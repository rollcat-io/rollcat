<script lang="ts">
	import { useGameContext } from '#lib/game/context';

	const { auth, game } = useGameContext();
	const message = $derived(game.error);
	const showDeposit = $derived(Boolean(auth.session) && /balance|deposit/i.test(message ?? ''));
</script>

{#if message}
	<div class="toast" role="alert">
		<span class="text">{message}</span>
		{#if showDeposit}
			<button
				type="button"
				class="action"
				onclick={() => {
					game.error = null;
					game.openDeposit();
				}}
			>
				DEPOSIT
			</button>
		{/if}
		<button type="button" class="close" aria-label="Dismiss" onclick={() => (game.error = null)}
			>×</button
		>
	</div>
{/if}

<style>
	.toast {
		position: absolute;
		top: calc(146px + env(safe-area-inset-top, 0px));
		left: 50%;
		transform: translateX(-50%);
		z-index: 40;
		display: flex;
		align-items: center;
		gap: 10px;
		max-width: min(92vw, 480px);
		padding: 9px 10px 9px 14px;
		border-radius: 10px;
		border: 1px solid rgba(255, 179, 71, 0.35);
		background: rgba(14, 8, 22, 0.94);
		box-shadow:
			0 12px 40px rgba(0, 0, 0, 0.55),
			0 0 30px rgba(255, 179, 71, 0.07);
		animation: toast-in 0.2s ease-out;
	}
	.text {
		font-size: 10px;
		letter-spacing: 0.08em;
		line-height: 1.4;
		color: #f2e9dc;
	}
	.action {
		flex: none;
		padding: 6px 9px;
		border-radius: 6px;
		border: 1px solid rgba(61, 255, 192, 0.4);
		background: rgba(61, 255, 192, 0.08);
		color: var(--neon);
		font-size: 8px;
		letter-spacing: 0.14em;
		cursor: pointer;
	}
	.close {
		flex: none;
		width: 24px;
		height: 24px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--muted);
		font-size: 16px;
		line-height: 1;
		cursor: pointer;
	}
	.close:hover {
		color: #fff;
	}
	@keyframes toast-in {
		from {
			opacity: 0;
			transform: translate(-50%, -6px);
		}
	}
	@media (max-width: 760px) {
		.toast {
			top: calc(190px + env(safe-area-inset-top, 0px));
		}
	}
</style>
