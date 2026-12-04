<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { formatTokenAmount, parseTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Modal from './Modal.svelte';
	import SolanaMark from './SolanaMark.svelte';
	import DepositAddress from './deposit/DepositAddress.svelte';
	import DepositQr from './deposit/DepositQr.svelte';
	import DepositVerify from './deposit/DepositVerify.svelte';
	import {
		fetchWalletBalance,
		sendWalletDeposit,
		verifyDepositSignature
	} from './deposit/deposit-api';

	const { auth, game } = useGameContext();

	let mode = $state<'simple' | 'advanced'>('simple');
	let amount = $state('1');
	let pastedSignature = $state('');
	let busy = $state(false);
	let verifying = $state(false);
	let error = $state<string | null>(null);
	let success = $state<{ text: string; amount?: number } | null>(null);
	let copied = $state(false);
	let walletBalance = $state<number | null>(null);
	let walletBalanceLoading = $state(false);
	let closeTimer: ReturnType<typeof setTimeout> | undefined;

	const FEE_RESERVE = 5000;
	const CLOSE_DELAY_MS = 1200;

	const address = $derived(game.config?.treasuryAddress ?? '');
	const decimals = $derived(game.config?.decimals ?? 9);
	const parsed = $derived(parseTokenAmount(amount, decimals));
	const canSend = $derived(Boolean(auth.getSigningSigner()));
	const waiting = $derived(busy || verifying);

	onMount(() => {
		void loadWalletBalance();
	});

	onDestroy(() => {
		if (closeTimer) clearTimeout(closeTimer);
	});

	async function loadWalletBalance(): Promise<void> {
		const wallet = auth.session?.wallet;
		const rpcUrl = game.config?.publicRpcUrl;
		if (!wallet || !rpcUrl) return;
		walletBalanceLoading = true;
		try {
			walletBalance = await fetchWalletBalance(rpcUrl, wallet);
		} catch {
			walletBalance = null;
		} finally {
			walletBalanceLoading = false;
		}
	}

	function maxAmount(): void {
		if (walletBalance === null) return;
		error = null;
		const max = Math.max(0, walletBalance - FEE_RESERVE);
		if (max <= 0) {
			error = 'Not enough SOL in your wallet to cover the network fee';
			return;
		}
		amount = formatTokenAmount(max, decimals, decimals);
	}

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
		if (typeof data.balanceUnits === 'number') {
			auth.updateBalance(data.balanceUnits, data.solBalanceUnits, data.catBalanceUnits);
		}
		success = data.alreadyCredited
			? { text: 'ALREADY CREDITED' }
			: { text: 'CREDITED', amount: data.amount ?? 0 };
		pastedSignature = '';
		void loadWalletBalance();
		if (closeTimer) clearTimeout(closeTimer);
		closeTimer = setTimeout(() => {
			game.depositOpen = false;
		}, CLOSE_DELAY_MS);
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
		if (walletBalance !== null && parsed > walletBalance - FEE_RESERVE) {
			error = 'Amount is larger than your available wallet balance';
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
	{#if auth.needsWallet}
		<button
			type="button"
			class="w-full cursor-pointer rounded-[10px] border border-neon/45 bg-neon/10 px-3 py-4 text-[12px] font-bold tracking-[0.16em] text-neon transition-[background] hover:bg-neon/15"
			onclick={() => {
				game.depositOpen = false;
				auth.openModal();
			}}
		>
			CONNECT WALLET
		</button>
	{:else if !address}
		<div class="p-5 text-center text-[12px] text-muted">
			Deposits are not configured on this deployment.
		</div>
	{:else}
		<div
			class="mb-4 grid grid-cols-2 gap-1 rounded-[10px] border border-white/8 bg-white/2 p-1"
			role="group"
			aria-label="Deposit mode"
		>
			<button
				type="button"
				class="cursor-pointer rounded-[7px] px-3 py-2.5 text-[10px] font-bold tracking-[0.18em] transition-[color,background] {mode ===
				'simple'
					? 'bg-neon/12 text-neon'
					: 'bg-transparent text-muted hover:text-[#dfe4ff]'}"
				aria-pressed={mode === 'simple'}
				onclick={() => (mode = 'simple')}
			>
				SIMPLE
			</button>
			<button
				type="button"
				class="cursor-pointer rounded-[7px] px-3 py-2.5 text-[10px] font-bold tracking-[0.18em] transition-[color,background] {mode ===
				'advanced'
					? 'bg-neon/12 text-neon'
					: 'bg-transparent text-muted hover:text-[#dfe4ff]'}"
				aria-pressed={mode === 'advanced'}
				onclick={() => (mode = 'advanced')}
			>
				ADVANCED
			</button>
		</div>

		<div
			class="mb-3 flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-white/2 px-3 py-2.5 text-[9.5px] tracking-[0.16em] text-muted"
		>
			<span>WALLET BALANCE</span>
			<span class="font-display text-[13px] font-bold tracking-[0.04em] text-[#f1f5ff]">
				{#if walletBalanceLoading}
					…
				{:else if walletBalance === null}
					—
				{:else}
					{formatTokenAmount(walletBalance, decimals)}
				{/if}
				<SolanaMark size={12} />
			</span>
		</div>

		<label
			class="mb-4 flex items-center gap-2 rounded-lg border border-white/10 bg-white/2 px-3 py-2.5 text-[9.5px] tracking-[0.18em] text-muted"
		>
			<span>AMOUNT</span>
			<input
				class="min-w-0 flex-1 border-0 bg-transparent text-right font-display text-base text-[#f1f4ff] outline-none"
				bind:value={amount}
				inputmode="decimal"
				autocomplete="off"
			/>
			<button
				type="button"
				class="flex-none cursor-pointer rounded-md border border-violet/35 bg-violet/10 px-2 py-1 text-[8px] tracking-[0.14em] text-[#d9c8ff] transition-colors hover:border-violet/60 disabled:cursor-not-allowed disabled:opacity-40"
				onclick={maxAmount}
				disabled={walletBalanceLoading || walletBalance === null || walletBalance <= FEE_RESERVE}
			>
				MAX
			</button>
			<SolanaMark size={13} />
		</label>

		<div class="grid">
			<div
				class="col-start-1 row-start-1 flex flex-col gap-3 {mode === 'simple' ? '' : 'invisible'}"
			>
				{#if !canSend}
					<p class="m-0 text-[10.5px] leading-[1.5] text-warn/90">
						Reconnect your wallet from the top bar to send directly, or switch to Advanced mode to
						pay from any wallet.
					</p>
				{/if}
				<button
					type="button"
					class="mt-auto cursor-pointer rounded-[10px] border border-neon/45 bg-neon/10 px-3 py-4 text-[12px] font-bold tracking-[0.16em] text-neon transition-[background] hover:enabled:bg-neon/15 disabled:cursor-wait disabled:opacity-45"
					onclick={sendWithWallet}
					disabled={!canSend || waiting}
				>
					{waiting ? 'WAITING FOR CONFIRMATION…' : 'DEPOSIT'}
				</button>
			</div>

			<div
				class="col-start-1 row-start-1 flex flex-col gap-5 {mode === 'advanced' ? '' : 'invisible'}"
			>
				<section class="flex flex-col gap-3.5">
					<div class="flex items-center gap-2.5">
						<span
							class="grid size-6 flex-none place-items-center rounded-full border border-neon/40 bg-neon/10 font-display text-[10px] font-bold text-neon"
							>1</span
						>
						<span class="font-display text-[11px] font-bold tracking-[0.18em] text-[#dfe4ff]">
							DEPOSIT SOL TO TREASURY
						</span>
					</div>
					<div class="grid grid-cols-[230px_1fr] gap-5 max-[560px]:grid-cols-1">
						<DepositQr {address} {decimals} {amount} />
						<DepositAddress {address} {copied} oncopy={copyAddress} />
					</div>
				</section>

				<section class="flex flex-col gap-3.5">
					<div class="flex items-center gap-2.5">
						<span
							class="grid size-6 flex-none place-items-center rounded-full border border-neon/40 bg-neon/10 font-display text-[10px] font-bold text-neon"
							>2</span
						>
						<span class="font-display text-[11px] font-bold tracking-[0.18em] text-[#dfe4ff]">
							VERIFY SIGNATURE
						</span>
					</div>
					<DepositVerify bind:signature={pastedSignature} {verifying} onsubmit={verifyPasted} />
				</section>
			</div>
		</div>

		{#if error}
			<div
				class="mt-3 rounded-lg border border-hot/30 bg-hot/10 px-3 py-2.5 text-[10.5px] leading-[1.45] text-[#ffd4e6]"
				role="alert"
			>
				{error}
			</div>
		{/if}
		{#if success}
			<div
				class="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-neon/30 bg-neon/10 px-3 py-2.5 text-[10.5px] leading-[1.45] text-[#c9ffec]"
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
