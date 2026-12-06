<script lang="ts">
	import { formatTokenAmount, parseTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Modal from './Modal.svelte';
	import WithdrawForm from './withdraw/WithdrawForm.svelte';
	import WithdrawSuccess from './withdraw/WithdrawSuccess.svelte';
	import { submitWithdrawal } from './withdraw/withdraw-api';

	const { auth, game } = useGameContext();

	let amount = $state('');
	let destination = $state(auth.session?.wallet ?? '');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let signature = $state<string | null>(null);
	let confirmed = $state(false);
	let withdrawnAmount = $state(0);
	let withdrawnFee = $state(0);
	let requestId = $state('');
	let requestKey = $state('');

	const balance = $derived(auth.session?.solBalanceUnits ?? 0);
	const catBalance = $derived(auth.session?.catBalanceUnits ?? 0);
	const referralSol = $derived(auth.session?.referralSolUnits ?? 0);
	const referralCat = $derived(auth.session?.referralCatUnits ?? 0);
	const decimals = $derived(game.config?.decimals ?? 9);
	const minWithdrawAmount = $derived(game.config?.minWithdrawAmount ?? 0);
	const minWithdrawFee = $derived(game.config?.withdrawFee ?? 0);
	const withdrawFeeBps = $derived(game.config?.withdrawFeeBps ?? 0);
	const parsed = $derived(parseTokenAmount(amount, decimals));
	const withdrawFee = $derived(withdrawalFee(parsed, withdrawFeeBps, minWithdrawFee));
	const network = $derived(game.config?.network ?? 'mainnet');

	function withdrawalFee(units: number | null, bps: number, minimum: number): number {
		if (!units || units <= 0) return Math.max(0, minimum);
		const proportional = Number(
			(BigInt(Math.floor(units)) * BigInt(Math.max(0, Math.floor(bps)))) / 10_000n
		);
		return Math.min(units, Math.max(proportional, minimum));
	}

	function maxAmount(): void {
		amount = formatTokenAmount(balance, decimals, decimals);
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
		if (parsed <= withdrawFee) {
			error = 'Amount is too small to cover the fee';
			return;
		}
		if (!destination.trim()) {
			error = 'Enter a destination wallet';
			return;
		}
		const key = `${parsed}:${destination.trim()}`;
		if (!requestId || requestKey !== key) {
			requestId = createRequestId();
			requestKey = key;
		}
		busy = true;
		signature = null;
		try {
			const data = await submitWithdrawal(parsed, destination, requestId);
			if (data.solBalanceUnits !== undefined) {
				auth.updateBalance(data.balanceUnits ?? 0, data.solBalanceUnits, data.catBalanceUnits);
			}
			if (!data.signature) {
				error =
					data.status === 'pending' || data.status === 'sent'
						? 'That withdrawal is already being processed. Use the admin reconciliation if it does not confirm.'
						: 'That withdrawal failed before broadcasting. Try a new request.';
				if (data.status === 'failed') {
					requestId = '';
					requestKey = '';
				}
				return;
			}
			signature = data.signature;
			confirmed = Boolean(data.confirmed);
			withdrawnAmount = data.net ?? data.amount ?? parsed;
			withdrawnFee = data.fee ?? 0;
			amount = '';
			requestId = '';
			requestKey = '';
		} catch (err) {
			error = err instanceof Error ? err.message : 'Withdrawal failed';
		} finally {
			busy = false;
		}
	}

	function createRequestId(): string {
		if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
			return crypto.randomUUID();
		}
		return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
	}
</script>

<Modal title="WITHDRAW SOL" onclose={() => (game.withdrawOpen = false)} wide>
	{#if auth.needsWallet}
		<button
			type="button"
			class="w-full cursor-pointer rounded-[10px] border border-neon/45 bg-neon/10 px-3 py-4 text-[12px] font-bold tracking-[0.16em] text-neon transition-[background] hover:bg-neon/15"
			onclick={() => {
				game.withdrawOpen = false;
				auth.openModal();
			}}
		>
			CONNECT WALLET
		</button>
	{:else if signature}
		<WithdrawSuccess
			{signature}
			{confirmed}
			amount={withdrawnAmount}
			fee={withdrawnFee}
			{decimals}
			{network}
		/>
	{:else}
		<WithdrawForm
			{balance}
			{catBalance}
			{referralSol}
			{referralCat}
			{decimals}
			{minWithdrawAmount}
			{withdrawFee}
			bind:amount
			bind:destination
			{busy}
			{error}
			onmax={maxAmount}
			onsubmit={submit}
		/>
	{/if}
</Modal>
