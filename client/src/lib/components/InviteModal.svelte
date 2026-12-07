<script lang="ts">
	import { onMount } from 'svelte';
	import { createGiftInvite, requestReferralInfo } from '#lib/api/referral';
	import { formatTokenAmount, parseTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import type { ReferralInfo } from '#lib/game/types';
	import Modal from './Modal.svelte';
	import SolanaMark from './SolanaMark.svelte';

	const { auth, game } = useGameContext();

	let info = $state<ReferralInfo | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let copied = $state(false);
	let copiedGift = $state<string | null>(null);
	let giftCode = $state('');
	let giftAmount = $state('');
	let creating = $state(false);

	const decimals = $derived(game.config?.decimals ?? 9);
	const link = $derived(info ? `${location.origin}/r/${encodeURIComponent(info.code)}` : '');
	const feePercent = $derived(
		info ? (info.feeBps / 100).toFixed(info.feeBps % 100 === 0 ? 0 : 2) + '%' : ''
	);

	onMount(() => {
		void refresh();
	});

	async function refresh(): Promise<void> {
		loading = true;
		error = null;
		try {
			info = await requestReferralInfo();
		} catch (caught) {
			error = caught instanceof Error ? caught.message : 'Could not load invites';
		} finally {
			loading = false;
		}
	}

	async function copyLink(): Promise<void> {
		if (!link) return;
		try {
			await navigator.clipboard.writeText(link);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			error = 'Could not copy the link';
		}
	}

	async function copyGift(code: string): Promise<void> {
		if (!info) return;
		try {
			await navigator.clipboard.writeText(
				`${location.origin}/r/${encodeURIComponent(info.code)}/${encodeURIComponent(code)}`
			);
			copiedGift = code;
			setTimeout(() => {
				if (copiedGift === code) copiedGift = null;
			}, 1500);
		} catch {
			error = 'Could not copy the link';
		}
	}

	async function create(): Promise<void> {
		error = null;
		const parsed = parseTokenAmount(giftAmount, decimals);
		if (!parsed || parsed <= 0) {
			error = 'Enter a valid amount';
			return;
		}
		if (!giftCode.trim()) {
			error = 'Enter an invite name';
			return;
		}
		creating = true;
		try {
			const result = await createGiftInvite(giftCode.trim(), parsed);
			auth.updateBalance(result.balanceUnits, result.solBalanceUnits, result.catBalanceUnits);
			giftCode = '';
			giftAmount = '';
			await refresh();
		} catch (caught) {
			error = caught instanceof Error ? caught.message : 'Could not create the invite';
		} finally {
			creating = false;
		}
	}
</script>

<Modal title="INVITE" onclose={() => auth.closeInvite()} wide>
	{#if loading}
		<div class="px-2 py-8 text-center text-[11px] tracking-[0.2em] text-muted">LOADING…</div>
	{:else if info}
		<div class="flex flex-col gap-4">
			<div class="rounded-xl border border-white/9 bg-white/2.5 px-3.5 py-3">
				<div class="text-[10px] tracking-[0.2em] text-muted">YOUR LINK</div>
				<div class="mt-2 flex items-center gap-2.5">
					<span class="min-w-0 flex-1 truncate font-mono text-[13px] text-[#e9ecff]">{link}</span>
					<button
						type="button"
						class="flex-none cursor-pointer rounded-md border border-neon/35 bg-neon/10 px-2.5 py-1.5 text-[10px] tracking-[0.14em] text-neon"
						onclick={copyLink}
					>
						{copied ? 'COPIED' : 'COPY'}
					</button>
				</div>
				<div class="mt-2.5 flex gap-3 text-[10px] tracking-[0.16em] text-muted">
					<span>{info.referred} INVITED</span>
					<span class="text-neon">{feePercent} OF LOSING STAKES</span>
				</div>
			</div>

			<form
				class="flex flex-col gap-2.5 rounded-xl border border-white/9 bg-white/2.5 px-3.5 py-3.5"
				onsubmit={(event) => {
					event.preventDefault();
					void create();
				}}
			>
				<div class="text-[10px] tracking-[0.2em] text-muted">GIFT INVITE · PAY SOL</div>
				<div class="grid grid-cols-[1fr_auto] gap-2.5">
					<input
						class="min-w-0 rounded-lg border border-white/10 bg-white/3 px-3 py-2.5 font-display text-[14px] tracking-[0.06em] text-[#f1f4ff] outline-none placeholder:text-muted/50 focus:border-violet/50"
						bind:value={giftCode}
						placeholder="NAME"
						maxlength={24}
						autocomplete="off"
						spellcheck="false"
					/>
					<label
						class="flex w-36 items-center gap-1.5 rounded-lg border border-white/10 bg-white/3 px-3 py-2.5 text-[10px] tracking-[0.12em] text-muted"
					>
						<input
							class="min-w-0 flex-1 border-0 bg-transparent text-right font-display text-[14px] text-[#f1f4ff] outline-none placeholder:text-muted/50"
							bind:value={giftAmount}
							placeholder="0.1"
							inputmode="decimal"
							autocomplete="off"
						/>
						<SolanaMark size={13} />
						<span class="text-[10px]">SOL</span>
					</label>
				</div>
				<button
					type="submit"
					class="cursor-pointer rounded-lg border border-violet/40 bg-violet/10 px-3 py-3 text-[11px] font-bold tracking-[0.2em] text-[#d9c8ff] transition-[background] hover:enabled:bg-violet/15 disabled:cursor-wait disabled:opacity-45"
					disabled={creating}
				>
					{creating ? 'CREATING…' : 'CREATE INVITE'}
				</button>
			</form>

			{#if info.giftInvites.length}
				<div class="flex flex-col gap-2">
					<div class="text-[10px] tracking-[0.2em] text-muted">GIFTS</div>
					{#each info.giftInvites as gift (gift.code)}
						<div
							class="flex items-center justify-between gap-3 rounded-lg border border-white/7 bg-white/2 px-3 py-2.5"
						>
							<div class="min-w-0">
								<div class="truncate font-display text-[14px] tracking-[0.04em] text-[#e9ecff]">
									{gift.code}
								</div>
								<div
									class="mt-0.5 flex items-center gap-1.5 text-[11px] tracking-[0.08em] text-muted"
								>
									<span class="inline-flex items-center gap-1 text-[#f1f4ff]">
										{formatTokenAmount(gift.amountUnits, decimals, decimals)}
										<SolanaMark size={12} />
										SOL
									</span>
									<span>·</span>
									<span class="font-semibold {gift.claimed ? 'text-neon' : 'text-warn/80'}">
										{gift.claimed ? (gift.claimedBy ?? 'CLAIMED').toUpperCase() : 'OPEN'}
									</span>
								</div>
							</div>
							<button
								type="button"
								class="flex-none cursor-pointer rounded-md border border-neon/35 bg-neon/10 px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-neon transition-[background] hover:bg-neon/15"
								onclick={() => copyGift(gift.code)}
							>
								{copiedGift === gift.code ? 'COPIED' : 'COPY LINK'}
							</button>
						</div>
					{/each}
				</div>
			{/if}

			{#if error}
				<div
					class="rounded-lg border border-hot/30 bg-hot/10 px-3 py-2.5 text-[12px] leading-[1.45] text-[#ffd4e6]"
					role="alert"
				>
					{error}
				</div>
			{/if}
		</div>
	{:else if error}
		<div
			class="rounded-lg border border-hot/30 bg-hot/10 px-3 py-2.5 text-[12px] leading-[1.45] text-[#ffd4e6]"
			role="alert"
		>
			{error}
		</div>
	{/if}
</Modal>
