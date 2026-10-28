<script lang="ts">
	import { formatSol, parseSolToLamports } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Modal from './Modal.svelte';

	const { auth, game } = useGameContext();

	let amount = $state('');
	let destination = $state(auth.session?.wallet ?? '');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let signature = $state<string | null>(null);
	let confirmed = $state(false);
	let withdrawnLamports = $state(0);

	const balance = $derived(auth.session?.balanceLamports ?? 0);
	const parsed = $derived(parseSolToLamports(amount));
	const network = $derived(game.config?.network ?? 'mainnet');

	function explorerUrl(sig: string): string {
		if (network === 'testnet') return `https://solscan.io/tx/${sig}?cluster=testnet`;
		if (network === 'localnet') {
			return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899`;
		}
		return `https://solscan.io/tx/${sig}`;
	}

	function maxAmount(): void {
		amount = formatSol(balance, 9);
	}

	async function submit(): Promise<void> {
		error = null;
		if (!parsed || parsed <= 0) {
			error = 'Enter a valid amount';
			return;
		}
		if (parsed > balance) {
			error = 'Amount is larger than your balance';
			return;
		}
		if (!destination.trim()) {
			error = 'Enter a destination wallet';
			return;
		}
		busy = true;
		signature = null;
		try {
			const response = await fetch('/api/withdraw', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					amountSol: formatSol(parsed, 9),
					destination: destination.trim()
				})
			});
			const data = (await response.json()) as {
				signature?: string;
				balanceLamports?: number;
				confirmed?: boolean;
				lamports?: number;
				error?: string;
			};
			if (!response.ok || !data.signature) {
				throw new Error(data.error ?? 'Withdrawal failed');
			}
			signature = data.signature;
			confirmed = Boolean(data.confirmed);
			withdrawnLamports = data.lamports ?? parsed;
			if (typeof data.balanceLamports === 'number') auth.updateBalance(data.balanceLamports);
			amount = '';
		} catch (err) {
			error = err instanceof Error ? err.message : 'Withdrawal failed';
		} finally {
			busy = false;
		}
	}
</script>

<Modal title="WITHDRAW SOL" onclose={() => (game.withdrawOpen = false)}>
	{#if signature}
		<div class="success" role="status">
			<div class="success-title">SENT</div>
			<div class="success-amount">{formatSol(withdrawnLamports)} SOL</div>
			<div class="success-note">
				{confirmed ? 'Confirmed on-chain.' : 'Broadcast. Confirmation is still pending.'}
			</div>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a href={explorerUrl(signature)} target="_blank" rel="noreferrer" class="explorer">
				VIEW ON EXPLORER
			</a>
		</div>
	{:else}
		<div class="balance-row">
			<span>AVAILABLE</span>
			<span class="balance-value">{formatSol(balance)} SOL</span>
		</div>

		<label class="field">
			<span>AMOUNT</span>
			<div class="input-row">
				<input bind:value={amount} inputmode="decimal" autocomplete="off" placeholder="0.00" />
				<button type="button" class="max" onclick={maxAmount}>MAX</button>
			</div>
		</label>

		<label class="field">
			<span>DESTINATION</span>
			<input bind:value={destination} autocomplete="off" spellcheck="false" />
		</label>

		<p class="hint">Withdrawals are sent on-chain from the house wallet. Minimum 0.001 SOL.</p>

		{#if error}
			<div class="error" role="alert">{error}</div>
		{/if}

		<button type="button" class="primary" onclick={submit} disabled={busy || balance <= 0}>
			{busy ? 'SENDING…' : 'WITHDRAW'}
		</button>
	{/if}
</Modal>

<style>
	.balance-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		margin-bottom: 16px;
		font-size: 8px;
		letter-spacing: 0.2em;
		color: var(--muted);
	}
	.balance-value {
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 700;
		letter-spacing: 0.04em;
		color: #f1f5ff;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-bottom: 12px;
		font-size: 8px;
		letter-spacing: 0.2em;
		color: var(--muted);
	}
	.field input {
		width: 100%;
		padding: 10px;
		border-radius: 8px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(255, 255, 255, 0.025);
		color: #f1f4ff;
		font-family: var(--font-display);
		font-size: 12px;
		letter-spacing: 0.02em;
		outline: none;
	}
	.field input:focus {
		border-color: rgba(34, 232, 255, 0.4);
	}
	.input-row {
		display: flex;
		gap: 7px;
	}
	.max {
		flex: none;
		padding: 0 12px;
		border-radius: 8px;
		border: 1px solid rgba(164, 92, 255, 0.35);
		background: rgba(164, 92, 255, 0.08);
		color: #d9c8ff;
		font-size: 8px;
		letter-spacing: 0.14em;
		cursor: pointer;
	}
	.hint {
		margin: 4px 0 14px;
		font-size: 9px;
		line-height: 1.5;
		color: var(--muted);
	}
	.primary {
		width: 100%;
		padding: 12px;
		border-radius: 9px;
		border: 1px solid rgba(255, 46, 136, 0.42);
		background: rgba(255, 46, 136, 0.08);
		color: #ffd2e6;
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.18em;
		cursor: pointer;
	}
	.primary:hover:not(:disabled) {
		background: rgba(255, 46, 136, 0.14);
	}
	.primary:disabled {
		opacity: 0.45;
		cursor: wait;
	}
	.error {
		margin-bottom: 12px;
		padding: 9px 10px;
		border-radius: 8px;
		border: 1px solid rgba(255, 46, 136, 0.3);
		background: rgba(255, 46, 136, 0.07);
		color: #ffd4e6;
		font-size: 9.5px;
		line-height: 1.45;
	}
	.success {
		padding: 22px 16px;
		border-radius: 12px;
		border: 1px solid rgba(61, 255, 192, 0.28);
		background: rgba(61, 255, 192, 0.05);
		text-align: center;
	}
	.success-title {
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 800;
		letter-spacing: 0.2em;
		color: var(--neon);
		text-shadow: 0 0 24px rgba(61, 255, 192, 0.4);
	}
	.success-amount {
		margin-top: 6px;
		font-family: var(--font-display);
		font-size: 16px;
		color: #edfff8;
	}
	.success-note {
		margin-top: 10px;
		font-size: 9px;
		color: var(--muted);
	}
	.explorer {
		display: inline-block;
		margin-top: 14px;
		font-size: 8px;
		letter-spacing: 0.18em;
		color: var(--ice);
		text-decoration: none;
	}
</style>
