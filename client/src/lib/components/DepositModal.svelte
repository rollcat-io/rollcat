<script lang="ts">
	import { formatTokenAmount, parseTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Modal from './Modal.svelte';
	import SolanaMark from './SolanaMark.svelte';
	import DepositAddress from './deposit/DepositAddress.svelte';
	import DepositQr from './deposit/DepositQr.svelte';
	import DepositVerify from './deposit/DepositVerify.svelte';
	import { sendWalletDeposit, verifyDepositSignature } from './deposit/deposit-api';

	const { auth, game } = useGameContext();

	let amount = $state('1');
	let pastedSignature = $state('');
	let busy = $state(false);
	let verifying = $state(false);
	let error = $state<string | null>(null);
	let success = $state<{ text: string; amount?: number } | null>(null);
	let copied = $state(false);

	const address = $derived(game.config?.treasuryAddress ?? '');
	const decimals = $derived(game.config?.decimals ?? 9);
	const parsed = $derived(parseTokenAmount(amount, decimals));

	async function copyAddress(): Promise<void> {
		if (!address) return;
		try {
			await navigator.clipboard.writeText(address);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			error = 'Could not copy the address';
		}
	}

	async function verify(signature: string, attempts = 1): Promise<void> {
		const data = await verifyDepositSignature(signature, attempts);
		if (typeof data.balanceUnits === 'number') auth.updateBalance(data.balanceUnits);
		success = data.alreadyCredited
			? { text: 'ALREADY CREDITED' }
			: { text: 'CREDITED', amount: data.amount ?? 0 };
		pastedSignature = '';
	}

	async function verifyPasted(): Promise<void> {
		if (!pastedSignature.trim()) {
			error = 'Paste a transaction signature first';
			return;
		}
		error = null;
		success = null;
		verifying = true;
		try {
			await verify(pastedSignature.trim(), 4);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Verification failed';
		} finally {
			verifying = false;
		}
	}

	async function sendWithWallet(): Promise<void> {
		error = null;
		success = null;
		const signer = auth.getSigningSigner();
		if (!signer) {
			error = 'Reconnect your wallet from the top bar to send directly.';
			return;
		}
		if (!parsed || parsed <= 0) {
			error = 'Enter a valid amount';
			return;
		}
		if (!address) {
			error = 'Deposits are unavailable';
			return;
		}
		busy = true;
		try {
			const txSignature = await sendWalletDeposit(
				signer,
				game.config!.publicRpcUrl,
				address,
				decimals,
				parsed
			);
			success = { text: 'TRANSACTION SENT — WAITING FOR CONFIRMATION' };
			verifying = true;
			await verify(txSignature, 12);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Deposit failed';
		} finally {
			busy = false;
			verifying = false;
		}
	}
</script>

<Modal title="DEPOSIT SOL" onclose={() => (game.depositOpen = false)} wide>
	{#if !address}
		<div class="p-5 text-center text-[11px] text-muted">
			Deposits are not configured on this deployment.
		</div>
	{:else}
		<div class="grid grid-cols-[190px_1fr] gap-4.5 max-[560px]:grid-cols-1">
			<DepositQr {address} {decimals} bind:amount />
			<DepositAddress
				{address}
				{copied}
				waiting={busy || verifying}
				canSend={Boolean(auth.getSigningSigner())}
				oncopy={copyAddress}
				onsend={sendWithWallet}
			/>
		</div>

		<div
			class="mt-4.5 mb-2.5 flex items-center gap-2.5 text-[8px] tracking-[0.2em] text-muted before:h-px before:flex-1 before:bg-white/7 before:content-[''] after:h-px after:flex-1 after:bg-white/7 after:content-['']"
		>
			<span>ALREADY SENT?</span>
		</div>

		<DepositVerify bind:signature={pastedSignature} {verifying} onsubmit={verifyPasted} />

		{#if error}
			<div
				class="mt-3 rounded-lg border border-hot/30 bg-hot/10 px-2.5 py-2.25 text-[9.5px] leading-[1.45] text-[#ffd4e6]"
				role="alert"
			>
				{error}
			</div>
		{/if}
		{#if success}
			<div
				class="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-neon/30 bg-neon/10 px-2.5 py-2.25 text-[9.5px] leading-[1.45] text-[#c9ffec]"
				role="status"
			>
				{success.text}
				{#if success.amount !== undefined}
					{formatTokenAmount(success.amount, decimals)} <SolanaMark size={11} />
				{/if}
			</div>
		{/if}
	{/if}
</Modal>
