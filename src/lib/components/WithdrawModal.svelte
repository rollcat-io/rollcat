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
		<div
			class="rounded-xl border border-neon/[0.28] bg-neon/5 px-4 py-[22px] text-center"
			role="status"
		>
			<div
				class="font-display text-[22px] font-extrabold tracking-[0.2em] text-neon [text-shadow:0_0_24px_rgba(61,255,192,0.4)]"
			>
				SENT
			</div>
			<div class="mt-1.5 font-display text-base text-[#edfff8]">
				{formatSol(withdrawnLamports)} SOL
			</div>
			<div class="mt-2.5 text-[9px] text-muted">
				{confirmed ? 'Confirmed on-chain.' : 'Broadcast. Confirmation is still pending.'}
			</div>
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				class="mt-3.5 inline-block text-[8px] tracking-[0.18em] text-ice no-underline"
				href={explorerUrl(signature)}
				target="_blank"
				rel="noreferrer"
			>
				VIEW ON EXPLORER
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	{:else}
		<div class="mb-4 flex items-baseline justify-between text-[8px] tracking-[0.2em] text-muted">
			<span>AVAILABLE</span>
			<span class="font-display text-[15px] font-bold tracking-[0.04em] text-[#f1f5ff]"
				>{formatSol(balance)} SOL</span
			>
		</div>

		<label class="mb-3 flex flex-col gap-1.5 text-[8px] tracking-[0.2em] text-muted">
			<span>AMOUNT</span>
			<div class="flex gap-[7px]">
				<input
					class="w-full rounded-lg border border-white/10 bg-white/[0.025] p-2.5 font-display text-xs tracking-[0.02em] text-[#f1f4ff] outline-none focus:border-ice/40"
					bind:value={amount}
					inputmode="decimal"
					autocomplete="off"
					placeholder="0.00"
				/>
				<button
					type="button"
					class="flex-none cursor-pointer rounded-lg border border-violet/35 bg-violet/10 px-3 text-[8px] tracking-[0.14em] text-[#d9c8ff]"
					onclick={maxAmount}>MAX</button
				>
			</div>
		</label>

		<label class="mb-3 flex flex-col gap-1.5 text-[8px] tracking-[0.2em] text-muted">
			<span>DESTINATION</span>
			<input
				class="w-full rounded-lg border border-white/10 bg-white/[0.025] p-2.5 font-display text-xs tracking-[0.02em] text-[#f1f4ff] outline-none focus:border-ice/40"
				bind:value={destination}
				autocomplete="off"
				spellcheck="false"
			/>
		</label>

		<p class="mt-1 mb-3.5 text-[9px] leading-[1.5] text-muted">
			Withdrawals are sent on-chain from the house wallet. Minimum 0.001 SOL.
		</p>

		{#if error}
			<div
				class="mb-3 rounded-lg border border-hot/30 bg-hot/10 px-2.5 py-[9px] text-[9.5px] leading-[1.45] text-[#ffd4e6]"
				role="alert"
			>
				{error}
			</div>
		{/if}

		<button
			type="button"
			class="w-full cursor-pointer rounded-[9px] border border-hot/[0.42] bg-hot/10 p-3 text-[9px] font-bold tracking-[0.18em] text-[#ffd2e6] hover:enabled:bg-hot/15 disabled:cursor-wait disabled:opacity-45"
			onclick={submit}
			disabled={busy || balance <= 0}
		>
			{busy ? 'SENDING…' : 'WITHDRAW'}
		</button>
	{/if}
</Modal>
