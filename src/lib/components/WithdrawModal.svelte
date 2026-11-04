<script lang="ts">
	import { formatSol, parseSolToLamports } from '#lib/game/economics';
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
	let withdrawnLamports = $state(0);

	const balance = $derived(auth.session?.balanceLamports ?? 0);
	const parsed = $derived(parseSolToLamports(amount));
	const network = $derived(game.config?.network ?? 'mainnet');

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
			const data = await submitWithdrawal(parsed, destination);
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
		<WithdrawSuccess {signature} {confirmed} lamports={withdrawnLamports} {network} />
	{:else}
		<WithdrawForm
			{balance}
			bind:amount
			bind:destination
			{busy}
			{error}
			onmax={maxAmount}
			onsubmit={submit}
		/>
	{/if}
</Modal>
