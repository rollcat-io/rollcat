<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import SolanaMark from './SolanaMark.svelte';
	import Modal from './Modal.svelte';

	const { auth, game } = useGameContext();

	const balance = $derived(auth.session?.balanceUnits ?? 0);
	const decimals = $derived(game.config?.decimals ?? 9);
	const needsWallet = $derived(auth.needsWallet);

	function deposit(): void {
		game.openDeposit();
	}

	function withdraw(): void {
		game.openWithdraw();
	}

	function connectWallet(): void {
		game.fundingOpen = false;
		auth.openModal();
	}
</script>

<Modal label="Balance" onclose={() => (game.fundingOpen = false)}>
	<div class="mb-4 flex min-h-7.5 items-center gap-2 pr-11">
		<span class="font-display text-[12px] font-bold tracking-[0.2em] text-[#eef1ff]">BALANCE</span>
		<SolanaMark size={16} />
		<span class="font-display text-[20px] font-bold tracking-[0.02em] text-[#f2fff9] tabular-nums">
			{formatTokenAmount(balance, decimals)}
		</span>
	</div>

	{#if needsWallet}
		<button
			type="button"
			class="w-full cursor-pointer rounded-[12px] border border-neon/32 bg-neon/5 px-4 py-5 text-[10px] font-bold tracking-[0.2em] text-neon transition-[border-color,background] hover:border-neon/65 hover:bg-neon/10"
			onclick={connectWallet}
		>
			CONNECT WALLET
		</button>
	{:else}
		<div class="grid grid-cols-2 gap-2.5">
			<button
				type="button"
				class="flex cursor-pointer flex-col items-center gap-2.5 rounded-[12px] border border-neon/32 bg-neon/5 px-4 py-5.5 text-neon transition-[border-color,background] hover:border-neon/65 hover:bg-neon/10"
				onclick={deposit}
			>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="size-7"
					aria-hidden="true"
				>
					<path d="M12 4v9" />
					<path d="m8.5 9.5 3.5 3.5 3.5-3.5" />
					<path d="M5 17.5h14" />
				</svg>
				<span class="font-display text-[9px] font-bold tracking-[0.22em]">DEPOSIT</span>
			</button>
			<button
				type="button"
				class="flex cursor-pointer flex-col items-center gap-2.5 rounded-[12px] border border-hot/32 bg-hot/5 px-4 py-5.5 text-hot transition-[border-color,background] hover:border-hot/65 hover:bg-hot/10"
				onclick={withdraw}
			>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="size-7"
					aria-hidden="true"
				>
					<path d="M12 13V4" />
					<path d="m8.5 7.5 3.5-3.5 3.5 3.5" />
					<path d="M5 17.5h14" />
				</svg>
				<span class="font-display text-[9px] font-bold tracking-[0.22em]">WITHDRAW</span>
			</button>
		</div>
	{/if}
</Modal>
