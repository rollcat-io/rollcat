<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import type { PageData } from './$types';
	import LoginModal from '#lib/components/LoginModal.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { formatSol, formatUtcTime, shortWallet } from '#lib/game/economics';
	import { AuthStore } from '#lib/stores/auth.svelte';

	let { data }: { data: PageData } = $props();

	const auth = new AuthStore();
	untrack(() => {
		auth.hydrate(
			data.wallet
				? {
						wallet: data.wallet,
						balanceLamports: 0,
						totalWonLamports: 0,
						totalSpentLamports: 0,
						gamesPlayed: 0
					}
				: null,
			data.authorized
		);
	});

	let toggling = $state(false);
	let toggleError = $state<string | null>(null);

	const cardClass = 'rounded-[14px] border bg-[#0a0716]/[0.72]';
	const cellClass = 'border-b border-white/[0.035] px-3 py-2';
	const headCellClass =
		'border-b border-white/[0.05] px-3 py-[9px] text-left text-[7px] font-medium tracking-[0.16em] text-muted';
	const monoClass = 'font-mono text-[8.5px]';
	const ghostClass =
		'cursor-pointer rounded-[7px] border border-white/10 bg-transparent px-[10px] py-[7px] text-[8px] tracking-[0.16em] text-muted-strong no-underline hover:border-ice/35 hover:text-white';
	const primaryClass =
		'inline-block cursor-pointer rounded-[9px] border border-neon/45 bg-neon/10 px-[18px] py-[11px] text-[9px] font-bold tracking-[0.16em] text-neon no-underline';
	const ghostPrimaryClass =
		'inline-block cursor-pointer rounded-[9px] border border-white/[0.14] bg-transparent px-[18px] py-[11px] text-[9px] font-bold tracking-[0.16em] text-muted-strong no-underline';
	const tableClass = 'w-full border-collapse whitespace-nowrap text-[9px]';
	const gateClass =
		'mx-auto mt-[12vh] w-[min(560px,100%)] rounded-[18px] border border-violet/[0.22] bg-[#090614]/[0.85] p-8 text-center shadow-[0_30px_90px_rgba(0,0,0,0.6),0_0_60px_rgba(164,92,255,0.07)] max-sm:mt-[8vh] max-sm:p-[22px]';
	const gateTitleClass =
		'mt-0 mb-2.5 font-display text-[clamp(20px,4vw,30px)] font-extrabold tracking-[0.08em] text-[#f2f4ff]';
	const gateCopyClass = 'mt-0 mb-5 text-[11px] leading-[1.6] text-muted-strong';

	const totals = $derived(data.snapshot?.totals ?? null);
	const treasury = $derived(data.treasury);
	const houseNet = $derived(
		totals
			? totals.settledStakeLamports + totals.settledFeeLamports - totals.totalPayoutLamports
			: 0
	);

	async function refresh(): Promise<void> {
		await invalidateAll();
	}

	async function switchWallet(): Promise<void> {
		await auth.logout();
		await invalidateAll();
		auth.openModal();
	}

	async function toggleGame(): Promise<void> {
		if (!treasury) return;
		toggling = true;
		toggleError = null;
		try {
			const response = await fetch('/api/admin/settings', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ gameEnabled: treasury.paused })
			});
			const body = (await response.json()) as { error?: string };
			if (!response.ok) throw new Error(body.error ?? 'Could not update settings');
			await invalidateAll();
		} catch (error) {
			toggleError = error instanceof Error ? error.message : 'Could not update settings';
		} finally {
			toggling = false;
		}
	}

	function netClass(value: number): string {
		return value > 0 ? 'text-neon' : value < 0 ? 'text-hot' : 'text-[#dfe4ff]';
	}

	function statusClass(status: string): string {
		if (status === 'won') return 'text-neon';
		if (status === 'lost') return 'text-hot';
		if (status === 'void') return 'text-muted';
		return 'text-warn';
	}
</script>

<main
	class="fixed inset-0 overflow-y-auto bg-ink bg-[radial-gradient(ellipse_at_75%_-10%,rgba(164,92,255,0.13),transparent_55%)]"
>
	<header
		class="sticky top-0 z-10 flex items-center gap-3 border-b border-white/[0.06] bg-ink/90 px-5 pt-[calc(14px_+_env(safe-area-inset-top,0px))] pb-3.5 backdrop-blur-[12px] max-sm:gap-2 max-sm:px-3 max-sm:pt-[calc(10px_+_env(safe-area-inset-top,0px))] max-sm:pb-2.5"
	>
		<a href={resolve('/')} class="no-underline" aria-label="Back to game"><Logo /></a>
		<span
			class="rounded-full border border-ice/[0.28] px-[7px] py-1 font-display text-[8px] font-bold tracking-[0.24em] text-ice"
			>ADMIN</span
		>
		<div class="flex-1"></div>
		<span class="text-[8px] tracking-[0.16em] text-muted max-sm:hidden"
			>{data.network.toUpperCase()}</span
		>
		{#if data.wallet}
			<span class="text-[8px] tracking-[0.16em] text-muted max-sm:hidden"
				>{shortWallet(data.wallet, 4, 4)}</span
			>
		{/if}
		<button type="button" class={ghostClass} onclick={refresh}>REFRESH</button>
		<a class={ghostClass} href={resolve('/')}>GAME</a>
	</header>

	<div
		class="mx-auto w-[min(1240px,100%)] px-5 pt-7 pb-[60px] max-sm:px-3 max-sm:pt-[18px] max-sm:pb-[50px]"
	>
		{#if !data.signedIn}
			<section class={gateClass}>
				<div class="mb-3 text-[8px] tracking-[0.32em] text-hot">GATED</div>
				<h1 class={gateTitleClass}>ADMIN CONSOLE</h1>
				<p class={gateCopyClass}>Connect the admin wallet and sign a message to continue.</p>
				<button type="button" class={primaryClass} onclick={() => auth.openModal()}
					>CONNECT WALLET</button
				>
				{#if data.configWarnings.length}
					<ul
						class="m-0 mt-[22px] list-none rounded-[10px] border border-warn/20 bg-warn/[0.04] p-3.5 text-left text-[9px] leading-[1.7] text-[#e7c79c]"
					>
						{#each data.configWarnings as warning (warning)}
							<li>{warning}</li>
						{/each}
					</ul>
				{/if}
			</section>
		{:else if !data.authorized}
			<section class={gateClass}>
				<div class="mb-3 text-[8px] tracking-[0.32em] text-hot">DENIED</div>
				<h1 class={gateTitleClass}>WALLET NOT AUTHORIZED</h1>
				<p class={gateCopyClass}>
					{shortWallet(data.wallet ?? '', 6, 6)} is not the configured admin wallet.
					{#if !data.adminWalletConfigured}
						Set <code class="text-ice">ADMIN_WALLET</code> on the server first.{/if}
				</p>
				<div class="flex justify-center gap-2.5">
					<button type="button" class={primaryClass} onclick={switchWallet}>SWITCH WALLET</button>
					<a class={ghostPrimaryClass} href={resolve('/')}>BACK TO GAME</a>
				</div>
			</section>
		{:else if totals && treasury}
			<section class="grid grid-cols-[1fr_1.35fr] gap-3.5 max-[900px]:grid-cols-1">
				<div
					class="{cardClass} flex flex-col gap-2.5 p-5 {treasury.playEnabled
						? 'border-neon/[0.22]'
						: 'border-warn/[0.28]'}"
				>
					<div
						class="flex items-center gap-2 font-display text-[11px] font-bold tracking-[0.12em] {treasury.playEnabled
							? 'text-neon'
							: 'text-warn'}"
					>
						<span class="size-[7px] rounded-full bg-current shadow-[0_0_12px_currentColor]"></span>
						<span>{treasury.playEnabled ? 'LIVE PLAY ENABLED' : 'LIVE PLAY DISABLED'}</span>
					</div>
					<div class="min-h-4 text-[10px] text-muted">
						{#if treasury.paused}
							Paused by admin
						{:else if treasury.reason === 'treasury_low'}
							Treasury cannot cover current liabilities
						{:else if treasury.reason === 'treasury_unconfigured'}
							No treasury wallet configured
						{:else if treasury.reason === 'rpc_unavailable'}
							Solana RPC is unreachable
						{:else}
							Payouts are fully covered
						{/if}
					</div>
					<button
						type="button"
						class="mt-1.5 cursor-pointer self-start rounded-lg border border-white/[0.14] bg-white/[0.03] px-3 py-[9px] text-[8px] tracking-[0.15em] text-muted-strong hover:enabled:border-white/30 hover:enabled:text-white disabled:cursor-wait disabled:opacity-55"
						onclick={toggleGame}
						disabled={toggling}
					>
						{toggling ? 'SAVING…' : treasury.paused ? 'RESUME LIVE PLAY' : 'PAUSE LIVE PLAY'}
					</button>
					{#if toggleError}<div class="text-[9px] text-hot">{toggleError}</div>{/if}
				</div>

				<div class="{cardClass} border-white/[0.07] px-5 py-[18px]">
					<div class="text-[8px] tracking-[0.22em] text-muted">TREASURY</div>
					<div
						class="mt-1 font-display text-[clamp(24px,4vw,36px)] font-bold text-[#f3f8ff] tabular-nums"
					>
						{formatSol(treasury.balanceLamports ?? 0)} SOL
					</div>
					<div class="mt-[3px] font-mono text-[9px] [overflow-wrap:anywhere] text-muted">
						{treasury.address ?? 'NOT CONFIGURED'}
					</div>
					<div class="mt-3.5 grid grid-cols-4 gap-2 max-[900px]:grid-cols-2">
						<div class="flex flex-col gap-[3px]">
							<span class="text-[7.5px] tracking-[0.14em] text-muted">LIABILITIES</span>
							<b class="font-display text-xs font-semibold text-[#dfe4ff] tabular-nums"
								>{formatSol(treasury.liabilitiesLamports)}</b
							>
						</div>
						<div class="flex flex-col gap-[3px]">
							<span class="text-[7.5px] tracking-[0.14em] text-muted">PENDING PAYOUTS</span>
							<b class="font-display text-xs font-semibold text-[#dfe4ff] tabular-nums"
								>{formatSol(treasury.pendingPotentialLamports)}</b
							>
						</div>
						<div class="flex flex-col gap-[3px]">
							<span class="text-[7.5px] tracking-[0.14em] text-muted">BUFFER</span>
							<b class="font-display text-xs font-semibold text-[#dfe4ff] tabular-nums"
								>{formatSol(treasury.bufferLamports)}</b
							>
						</div>
						<div class="flex flex-col gap-[3px]">
							<span class="text-[7.5px] tracking-[0.14em] text-muted">SURPLUS</span>
							<b
								class="font-display text-xs font-semibold tabular-nums {netClass(
									treasury.surplusLamports ?? 0
								)}"
							>
								{treasury.surplusLamports === null ? '—' : formatSol(treasury.surplusLamports)}
							</b>
						</div>
					</div>
					<div
						class="mt-3 flex justify-between border-t border-white/[0.06] pt-2.5 text-[8px] tracking-[0.14em] text-muted"
					>
						<span>Signing key</span>
						<b
							class={treasury.keyConfigured
								? treasury.keyMatchesAddress === false
									? 'text-hot'
									: 'text-neon'
								: 'text-hot'}
						>
							{treasury.keyConfigured
								? treasury.keyMatchesAddress === false
									? 'MISMATCH'
									: 'OK'
								: 'MISSING'}
						</b>
					</div>
				</div>
			</section>

			{#if data.configWarnings.length}
				<div
					class="mt-3.5 rounded-[10px] border border-warn/20 bg-warn/[0.04] px-[13px] py-2.5 text-[9px] leading-[1.7] text-[#e7c79c]"
				>
					{#each data.configWarnings as warning (warning)}
						<div>{warning}</div>
					{/each}
				</div>
			{/if}

			<section class="mt-3.5 grid grid-cols-4 gap-2.5 max-[900px]:grid-cols-2">
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">PLAYERS</span>
					<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums"
						>{totals.users}</b
					>
				</div>
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">ROUNDS</span>
					<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums"
						>{totals.games}</b
					>
					<i class="text-[8px] text-muted not-italic">{totals.pendingGames} pending</i>
				</div>
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">WAGERED</span>
					<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums"
						>{formatSol(totals.totalStakeLamports)}</b
					>
				</div>
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">FEES</span>
					<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums"
						>{formatSol(totals.totalFeeLamports)}</b
					>
				</div>
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">PAYOUTS</span>
					<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums"
						>{formatSol(totals.totalPayoutLamports)}</b
					>
				</div>
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">HOUSE NET</span>
					<b class="font-display text-[19px] font-semibold tabular-nums {netClass(houseNet)}"
						>{formatSol(houseNet)}</b
					>
					<i class="text-[8px] text-muted not-italic">settled rounds</i>
				</div>
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">DEPOSITS</span>
					<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums"
						>{formatSol(totals.depositsLamports)}</b
					>
					<i class="text-[8px] text-muted not-italic">{totals.depositsCount} tx</i>
				</div>
				<div class="{cardClass} flex flex-col gap-1 border-white/[0.07] p-3.5">
					<span class="text-[7.5px] tracking-[0.2em] text-muted">WITHDRAWALS</span>
					<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums"
						>{totals.withdrawalsCount}</b
					>
					<i class="text-[8px] text-muted not-italic">{totals.pendingWithdrawals} pending</i>
				</div>
			</section>

			<section class="{cardClass} mt-3.5 overflow-hidden border-white/[0.07]">
				<div
					class="flex items-baseline justify-between gap-2.5 border-b border-white/[0.06] px-[15px] py-[13px]"
				>
					<h2 class="m-0 font-display text-[10px] font-bold tracking-[0.2em] text-[#dfe3ff]">
						RECENT ROUNDS
					</h2>
					<span class="text-[8px] text-muted"
						>{data.durationSeconds}s · {formatSol(data.stakeLamports)} SOL · {(
							data.feeBps / 100
						).toFixed(2)}% fee</span
					>
				</div>
				<div class="overflow-x-auto">
					<table class={tableClass}>
						<thead>
							<tr>
								<th class={headCellClass}>TIME</th>
								<th class={headCellClass}>WALLET</th>
								<th class={headCellClass}>SIDE</th>
								<th class={headCellClass}>START</th>
								<th class={headCellClass}>END</th>
								<th class={headCellClass}>STAKE</th>
								<th class={headCellClass}>RESULT</th>
								<th class={headCellClass}>PAYOUT</th>
							</tr>
						</thead>
						<tbody class="text-[#b9bed9] [&>tr:last-child>td]:border-b-0">
							{#each data.snapshot?.recentGames ?? [] as row (row.id)}
								<tr>
									<td class="{cellClass} {monoClass}">{formatUtcTime(row.created_at)}</td>
									<td class="{cellClass} {monoClass}">{shortWallet(row.wallet)}</td>
									<td class="{cellClass} {row.direction === 'up' ? 'text-neon' : 'text-hot'}">
										{row.direction.toUpperCase()}
									</td>
									<td class="{cellClass} {monoClass}">{row.start_price?.toFixed(2) ?? '—'}</td>
									<td class="{cellClass} {monoClass}">{row.end_price?.toFixed(2) ?? '—'}</td>
									<td class="{cellClass} {monoClass}">{formatSol(row.stake_lamports)}</td>
									<td class="{cellClass} {statusClass(row.status)}">{row.status.toUpperCase()}</td>
									<td class="{cellClass} {monoClass}">{formatSol(row.payout_lamports)}</td>
								</tr>
							{:else}
								<tr><td colspan="8" class="p-5 text-center text-muted">No rounds yet</td></tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>

			<div class="grid grid-cols-2 gap-3.5 max-[900px]:grid-cols-1">
				<section class="{cardClass} mt-3.5 min-w-0 overflow-hidden border-white/[0.07]">
					<div class="border-b border-white/[0.06] px-[15px] py-[13px]">
						<h2 class="m-0 font-display text-[10px] font-bold tracking-[0.2em] text-[#dfe3ff]">
							DEPOSITS
						</h2>
					</div>
					<div class="overflow-x-auto">
						<table class={tableClass}>
							<thead>
								<tr>
									<th class={headCellClass}>TIME</th>
									<th class={headCellClass}>WALLET</th>
									<th class={headCellClass}>AMOUNT</th>
									<th class={headCellClass}>SIGNATURE</th>
								</tr>
							</thead>
							<tbody class="text-[#b9bed9] [&>tr:last-child>td]:border-b-0">
								{#each data.snapshot?.recentDeposits ?? [] as row (row.signature)}
									<tr>
										<td class="{cellClass} {monoClass}">{formatUtcTime(row.created_at)}</td>
										<td class="{cellClass} {monoClass}">{shortWallet(row.wallet)}</td>
										<td class="{cellClass} {monoClass} text-neon">{formatSol(row.lamports)}</td>
										<td class="{cellClass} {monoClass}">{shortWallet(row.signature, 5, 5)}</td>
									</tr>
								{:else}
									<tr><td colspan="4" class="p-5 text-center text-muted">No deposits yet</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>

				<section class="{cardClass} mt-3.5 min-w-0 overflow-hidden border-white/[0.07]">
					<div class="border-b border-white/[0.06] px-[15px] py-[13px]">
						<h2 class="m-0 font-display text-[10px] font-bold tracking-[0.2em] text-[#dfe3ff]">
							WITHDRAWALS
						</h2>
					</div>
					<div class="overflow-x-auto">
						<table class={tableClass}>
							<thead>
								<tr>
									<th class={headCellClass}>TIME</th>
									<th class={headCellClass}>WALLET</th>
									<th class={headCellClass}>AMOUNT</th>
									<th class={headCellClass}>STATUS</th>
								</tr>
							</thead>
							<tbody class="text-[#b9bed9] [&>tr:last-child>td]:border-b-0">
								{#each data.snapshot?.recentWithdrawals ?? [] as row (row.id)}
									<tr>
										<td class="{cellClass} {monoClass}">{formatUtcTime(row.created_at)}</td>
										<td class="{cellClass} {monoClass}">{shortWallet(row.wallet)}</td>
										<td class="{cellClass} {monoClass}">{formatSol(row.lamports)}</td>
										<td
											class="{cellClass} {row.status === 'confirmed'
												? 'text-neon'
												: row.status === 'failed'
													? 'text-hot'
													: 'text-warn'}"
										>
											{row.status.toUpperCase()}
										</td>
									</tr>
								{:else}
									<tr><td colspan="4" class="p-5 text-center text-muted">No withdrawals yet</td></tr
									>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		{/if}
	</div>

	{#if auth.modalOpen}
		<LoginModal {auth} onAuthenticated={refresh} />
	{/if}
</main>
