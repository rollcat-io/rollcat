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
		return value > 0 ? 'positive' : value < 0 ? 'negative' : '';
	}

	function statusClass(status: string): string {
		if (status === 'won') return 'positive';
		if (status === 'lost') return 'negative';
		if (status === 'void') return 'muted';
		return 'pending';
	}
</script>

<main class="admin">
	<header class="bar">
		<a href={resolve('/')} class="brand-link" aria-label="Back to game"><Logo /></a>
		<span class="admin-tag">ADMIN</span>
		<div class="spacer"></div>
		<span class="network">{data.network.toUpperCase()}</span>
		{#if data.wallet}
			<span class="wallet">{shortWallet(data.wallet, 4, 4)}</span>
		{/if}
		<button type="button" class="ghost" onclick={refresh}>REFRESH</button>
		<a class="ghost" href={resolve('/')}>GAME</a>
	</header>

	<div class="content">
		{#if !data.signedIn}
			<section class="gate">
				<div class="gate-kicker">GATED</div>
				<h1>ADMIN CONSOLE</h1>
				<p>Connect the admin wallet and sign a message to continue.</p>
				<button type="button" class="primary" onclick={() => auth.openModal()}
					>CONNECT WALLET</button
				>
				{#if data.configWarnings.length}
					<ul class="warnings">
						{#each data.configWarnings as warning (warning)}
							<li>{warning}</li>
						{/each}
					</ul>
				{/if}
			</section>
		{:else if !data.authorized}
			<section class="gate">
				<div class="gate-kicker">DENIED</div>
				<h1>WALLET NOT AUTHORIZED</h1>
				<p>
					{shortWallet(data.wallet ?? '', 6, 6)} is not the configured admin wallet.
					{#if !data.adminWalletConfigured}
						Set <code>ADMIN_WALLET</code> on the server first.{/if}
				</p>
				<div class="gate-actions">
					<button type="button" class="primary" onclick={switchWallet}>SWITCH WALLET</button>
					<a class="primary ghost-primary" href={resolve('/')}>BACK TO GAME</a>
				</div>
			</section>
		{:else if totals && treasury}
			<section class="overview">
				<div class="status-card" class:offline={!treasury.playEnabled}>
					<div class="status-top">
						<span class="status-dot"></span>
						<span>{treasury.playEnabled ? 'LIVE PLAY ENABLED' : 'LIVE PLAY DISABLED'}</span>
					</div>
					<div class="status-reason">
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
					<button type="button" class="toggle" onclick={toggleGame} disabled={toggling}>
						{toggling ? 'SAVING…' : treasury.paused ? 'RESUME LIVE PLAY' : 'PAUSE LIVE PLAY'}
					</button>
					{#if toggleError}<div class="inline-error">{toggleError}</div>{/if}
				</div>

				<div class="treasury-card">
					<div class="card-label">TREASURY</div>
					<div class="treasury-balance">{formatSol(treasury.balanceLamports ?? 0)} SOL</div>
					<div class="treasury-address">{treasury.address ?? 'NOT CONFIGURED'}</div>
					<div class="treasury-grid">
						<div><span>LIABILITIES</span><b>{formatSol(treasury.liabilitiesLamports)}</b></div>
						<div>
							<span>PENDING PAYOUTS</span><b>{formatSol(treasury.pendingPotentialLamports)}</b>
						</div>
						<div><span>BUFFER</span><b>{formatSol(treasury.bufferLamports)}</b></div>
						<div>
							<span>SURPLUS</span>
							<b class={netClass(treasury.surplusLamports ?? 0)}>
								{treasury.surplusLamports === null ? '—' : formatSol(treasury.surplusLamports)}
							</b>
						</div>
					</div>
					<div class="key-row">
						<span>Signing key</span>
						<b
							class={treasury.keyConfigured
								? treasury.keyMatchesAddress === false
									? 'negative'
									: 'positive'
								: 'negative'}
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
				<div class="banner">
					{#each data.configWarnings as warning (warning)}
						<div>{warning}</div>
					{/each}
				</div>
			{/if}

			<section class="stats">
				<div class="stat">
					<span>PLAYERS</span>
					<b>{totals.users}</b>
				</div>
				<div class="stat">
					<span>ROUNDS</span>
					<b>{totals.games}</b>
					<i>{totals.pendingGames} pending</i>
				</div>
				<div class="stat">
					<span>WAGERED</span>
					<b>{formatSol(totals.totalStakeLamports)}</b>
				</div>
				<div class="stat">
					<span>FEES</span>
					<b>{formatSol(totals.totalFeeLamports)}</b>
				</div>
				<div class="stat">
					<span>PAYOUTS</span>
					<b>{formatSol(totals.totalPayoutLamports)}</b>
				</div>
				<div class="stat">
					<span>HOUSE NET</span>
					<b class={netClass(houseNet)}>{formatSol(houseNet)}</b>
					<i>settled rounds</i>
				</div>
				<div class="stat">
					<span>DEPOSITS</span>
					<b>{formatSol(totals.depositsLamports)}</b>
					<i>{totals.depositsCount} tx</i>
				</div>
				<div class="stat">
					<span>WITHDRAWALS</span>
					<b>{totals.withdrawalsCount}</b>
					<i>{totals.pendingWithdrawals} pending</i>
				</div>
			</section>

			<section class="table-card">
				<div class="table-head">
					<h2>RECENT ROUNDS</h2>
					<span
						>{data.durationSeconds}s · {formatSol(data.stakeLamports)} SOL · {(
							data.feeBps / 100
						).toFixed(2)}% fee</span
					>
				</div>
				<div class="scroll">
					<table>
						<thead>
							<tr>
								<th>TIME</th>
								<th>WALLET</th>
								<th>SIDE</th>
								<th>START</th>
								<th>END</th>
								<th>STAKE</th>
								<th>RESULT</th>
								<th>PAYOUT</th>
							</tr>
						</thead>
						<tbody>
							{#each data.snapshot?.recentGames ?? [] as row (row.id)}
								<tr>
									<td class="mono">{formatUtcTime(row.created_at)}</td>
									<td class="mono">{shortWallet(row.wallet)}</td>
									<td
										class:positive={row.direction === 'up'}
										class:negative={row.direction === 'down'}
									>
										{row.direction.toUpperCase()}
									</td>
									<td class="mono">{row.start_price?.toFixed(2) ?? '—'}</td>
									<td class="mono">{row.end_price?.toFixed(2) ?? '—'}</td>
									<td class="mono">{formatSol(row.stake_lamports)}</td>
									<td class={statusClass(row.status)}>{row.status.toUpperCase()}</td>
									<td class="mono">{formatSol(row.payout_lamports)}</td>
								</tr>
							{:else}
								<tr><td colspan="8" class="empty">No rounds yet</td></tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>

			<div class="split">
				<section class="table-card">
					<div class="table-head"><h2>DEPOSITS</h2></div>
					<div class="scroll">
						<table>
							<thead><tr><th>TIME</th><th>WALLET</th><th>AMOUNT</th><th>SIGNATURE</th></tr></thead>
							<tbody>
								{#each data.snapshot?.recentDeposits ?? [] as row (row.signature)}
									<tr>
										<td class="mono">{formatUtcTime(row.created_at)}</td>
										<td class="mono">{shortWallet(row.wallet)}</td>
										<td class="mono positive">{formatSol(row.lamports)}</td>
										<td class="mono">{shortWallet(row.signature, 5, 5)}</td>
									</tr>
								{:else}
									<tr><td colspan="4" class="empty">No deposits yet</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>

				<section class="table-card">
					<div class="table-head"><h2>WITHDRAWALS</h2></div>
					<div class="scroll">
						<table>
							<thead><tr><th>TIME</th><th>WALLET</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
							<tbody>
								{#each data.snapshot?.recentWithdrawals ?? [] as row (row.id)}
									<tr>
										<td class="mono">{formatUtcTime(row.created_at)}</td>
										<td class="mono">{shortWallet(row.wallet)}</td>
										<td class="mono">{formatSol(row.lamports)}</td>
										<td
											class={row.status === 'confirmed'
												? 'positive'
												: row.status === 'failed'
													? 'negative'
													: 'pending'}
										>
											{row.status.toUpperCase()}
										</td>
									</tr>
								{:else}
									<tr><td colspan="4" class="empty">No withdrawals yet</td></tr>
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

<style>
	.admin {
		position: fixed;
		inset: 0;
		overflow-y: auto;
		background:
			radial-gradient(ellipse at 75% -10%, rgba(164, 92, 255, 0.13), transparent 55%), #05030c;
	}
	.bar {
		position: sticky;
		top: 0;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: calc(14px + env(safe-area-inset-top, 0px)) 20px 14px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.06);
		background: rgba(5, 3, 12, 0.9);
		backdrop-filter: blur(12px);
	}
	.brand-link {
		text-decoration: none;
	}
	.admin-tag {
		font-family: var(--font-display);
		font-size: 8px;
		font-weight: 700;
		letter-spacing: 0.24em;
		color: var(--ice);
		border: 1px solid rgba(34, 232, 255, 0.28);
		border-radius: 999px;
		padding: 4px 7px;
	}
	.spacer {
		flex: 1;
	}
	.network,
	.wallet {
		font-size: 8px;
		letter-spacing: 0.16em;
		color: var(--muted);
	}
	.ghost {
		padding: 7px 10px;
		border-radius: 7px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background: transparent;
		color: var(--muted-strong);
		font-size: 8px;
		letter-spacing: 0.16em;
		text-decoration: none;
		cursor: pointer;
	}
	.ghost:hover {
		border-color: rgba(34, 232, 255, 0.35);
		color: #fff;
	}
	.content {
		width: min(1240px, 100%);
		margin: 0 auto;
		padding: 28px 20px 60px;
	}
	.gate {
		width: min(560px, 100%);
		margin: 12vh auto 0;
		padding: 32px;
		border-radius: 18px;
		border: 1px solid rgba(164, 92, 255, 0.22);
		background: rgba(9, 6, 20, 0.85);
		box-shadow:
			0 30px 90px rgba(0, 0, 0, 0.6),
			0 0 60px rgba(164, 92, 255, 0.07);
		text-align: center;
	}
	.gate-kicker {
		font-size: 8px;
		letter-spacing: 0.32em;
		color: var(--hot);
		margin-bottom: 12px;
	}
	h1 {
		margin: 0 0 10px;
		font-family: var(--font-display);
		font-size: clamp(20px, 4vw, 30px);
		font-weight: 800;
		letter-spacing: 0.08em;
		color: #f2f4ff;
	}
	.gate p {
		margin: 0 0 20px;
		font-size: 11px;
		line-height: 1.6;
		color: var(--muted-strong);
	}
	.gate code {
		color: var(--ice);
	}
	.primary {
		display: inline-block;
		padding: 11px 18px;
		border-radius: 9px;
		border: 1px solid rgba(61, 255, 192, 0.45);
		background: rgba(61, 255, 192, 0.08);
		color: var(--neon);
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-decoration: none;
		cursor: pointer;
	}
	.ghost-primary {
		border-color: rgba(255, 255, 255, 0.14);
		background: transparent;
		color: var(--muted-strong);
	}
	.gate-actions {
		display: flex;
		gap: 10px;
		justify-content: center;
	}
	.warnings {
		margin: 22px 0 0;
		padding: 14px;
		list-style: none;
		border-radius: 10px;
		border: 1px solid rgba(255, 179, 71, 0.2);
		background: rgba(255, 179, 71, 0.04);
		font-size: 9px;
		line-height: 1.7;
		color: #e7c79c;
		text-align: left;
	}
	.overview {
		display: grid;
		grid-template-columns: 1fr 1.35fr;
		gap: 14px;
	}
	.status-card,
	.treasury-card,
	.stat,
	.table-card {
		border: 1px solid rgba(255, 255, 255, 0.07);
		background: rgba(10, 7, 22, 0.72);
		border-radius: 14px;
	}
	.status-card {
		padding: 20px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		border-color: rgba(61, 255, 192, 0.22);
	}
	.status-card.offline {
		border-color: rgba(255, 179, 71, 0.28);
	}
	.status-top {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: var(--font-display);
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.12em;
		color: var(--neon);
	}
	.offline .status-top {
		color: #ffb347;
	}
	.status-dot {
		width: 7px;
		height: 7px;
		border-radius: 999px;
		background: currentColor;
		box-shadow: 0 0 12px currentColor;
	}
	.status-reason {
		font-size: 10px;
		color: var(--muted);
		min-height: 16px;
	}
	.toggle {
		align-self: flex-start;
		margin-top: 6px;
		padding: 9px 12px;
		border-radius: 8px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		background: rgba(255, 255, 255, 0.03);
		color: var(--muted-strong);
		font-size: 8px;
		letter-spacing: 0.15em;
		cursor: pointer;
	}
	.toggle:hover:not(:disabled) {
		color: #fff;
		border-color: rgba(255, 255, 255, 0.3);
	}
	.inline-error {
		font-size: 9px;
		color: var(--hot);
	}
	.treasury-card {
		padding: 18px 20px;
	}
	.card-label {
		font-size: 8px;
		letter-spacing: 0.22em;
		color: var(--muted);
	}
	.treasury-balance {
		margin-top: 4px;
		font-family: var(--font-display);
		font-size: clamp(24px, 4vw, 36px);
		font-weight: 700;
		color: #f3f8ff;
		font-variant-numeric: tabular-nums;
	}
	.treasury-address {
		margin-top: 3px;
		font-family: ui-monospace, monospace;
		font-size: 9px;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.treasury-grid {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
		margin-top: 14px;
	}
	.treasury-grid div {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.treasury-grid span {
		font-size: 7.5px;
		letter-spacing: 0.14em;
		color: var(--muted);
	}
	.treasury-grid b {
		font-family: var(--font-display);
		font-size: 12px;
		font-weight: 600;
		color: #dfe4ff;
		font-variant-numeric: tabular-nums;
	}
	.key-row {
		margin-top: 12px;
		padding-top: 10px;
		border-top: 1px solid rgba(255, 255, 255, 0.06);
		display: flex;
		justify-content: space-between;
		font-size: 8px;
		letter-spacing: 0.14em;
		color: var(--muted);
	}
	.banner {
		margin-top: 14px;
		padding: 10px 13px;
		border-radius: 10px;
		border: 1px solid rgba(255, 179, 71, 0.2);
		background: rgba(255, 179, 71, 0.04);
		font-size: 9px;
		line-height: 1.7;
		color: #e7c79c;
	}
	.stats {
		margin-top: 14px;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 10px;
	}
	.stat {
		padding: 14px 15px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.stat span {
		font-size: 7.5px;
		letter-spacing: 0.2em;
		color: var(--muted);
	}
	.stat b {
		font-family: var(--font-display);
		font-size: 19px;
		font-weight: 600;
		color: #eef1ff;
		font-variant-numeric: tabular-nums;
	}
	.stat i {
		font-style: normal;
		font-size: 8px;
		color: var(--muted);
	}
	.table-card {
		margin-top: 14px;
		overflow: hidden;
	}
	.table-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		padding: 13px 15px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.06);
	}
	.table-head h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.2em;
		color: #dfe3ff;
	}
	.table-head span {
		font-size: 8px;
		color: var(--muted);
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 9px;
		white-space: nowrap;
	}
	th {
		padding: 9px 12px;
		text-align: left;
		font-size: 7px;
		font-weight: 500;
		letter-spacing: 0.16em;
		color: var(--muted);
		border-bottom: 1px solid rgba(255, 255, 255, 0.05);
	}
	td {
		padding: 8px 12px;
		color: #b9bed9;
		border-bottom: 1px solid rgba(255, 255, 255, 0.035);
	}
	tr:last-child td {
		border-bottom: 0;
	}
	.mono {
		font-family: ui-monospace, monospace;
		font-size: 8.5px;
	}
	.positive {
		color: var(--neon) !important;
	}
	.negative {
		color: var(--hot) !important;
	}
	.pending {
		color: #ffb347 !important;
	}
	.muted {
		color: var(--muted) !important;
	}
	.empty {
		padding: 20px;
		text-align: center;
		color: var(--muted);
	}
	.split {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
	}
	.split .table-card {
		min-width: 0;
	}
	@media (max-width: 900px) {
		.overview,
		.split {
			grid-template-columns: 1fr;
		}
		.stats {
			grid-template-columns: repeat(2, 1fr);
		}
		.treasury-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (max-width: 640px) {
		.bar {
			padding: calc(10px + env(safe-area-inset-top, 0px)) 12px 10px;
			gap: 8px;
		}
		.network,
		.wallet {
			display: none;
		}
		.content {
			padding: 18px 12px 50px;
		}
		.gate {
			padding: 22px;
			margin-top: 8vh;
		}
	}
</style>
