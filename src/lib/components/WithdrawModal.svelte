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

	const balance = $derived(auth.session?.balanceUnits ?? 0);
	const decimals = $derived(game.config?.tokenDecimals ?? 6);
	const symbol = $derived(game.config?.tokenSymbol ?? 'RINU');
	const parsed = $derived(parseTokenAmount(amount, decimals));
	const network = $derived(game.config?.network ?? 'mainnet');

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
		if (!destination.trim()) {
			error = 'Enter a destination wallet';
			return;
		}
		busy = true;
		signature = null;
		try {
			const data = await submitWithdrawal(parsed, destination, decimals);
			signature = data.signature;
			confirmed = Boolean(data.confirmed);
			withdrawnAmount = data.amount ?? parsed;
			if (typeof data.balanceUnits === 'number') auth.updateBalance(data.balanceUnits);
			amount = '';
		} catch (err) {
			error = err instanceof Error ? err.message : 'Withdrawal failed';
		} finally {
			busy = false;
		}
	}
</script>

<Modal title="WITHDRAW RINU" onclose={() => (game.withdrawOpen = false)}>
	{#if signature}
		<WithdrawSuccess
			{signature}
			{confirmed}
			amount={withdrawnAmount}
			{decimals}
			{symbol}
			{network}
		/>
	{:else}
		<WithdrawForm
			{balance}
			{decimals}
			{symbol}
			bind:amount
			bind:destination
			{busy}
			{error}
			onmax={maxAmount}
			onsubmit={submit}
		/>
	{/if}
</Modal>
