<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { untrack } from 'svelte';
	import type { PageData } from './$types';
	import AdminGate from '#lib/components/admin/AdminGate.svelte';
	import AdminHeader from '#lib/components/admin/AdminHeader.svelte';
	import AdminStats from '#lib/components/admin/AdminStats.svelte';
	import ConfigWarnings from '#lib/components/admin/ConfigWarnings.svelte';
	import RecentActivity from '#lib/components/admin/RecentActivity.svelte';
	import RecentGames from '#lib/components/admin/RecentGames.svelte';
	import TreasuryPanel from '#lib/components/admin/TreasuryPanel.svelte';
	import LoginModal from '#lib/components/LoginModal.svelte';
	import { AuthStore } from '#lib/stores/auth.svelte';

	let { data }: { data: PageData } = $props();

	const auth = new AuthStore();
	untrack(() => {
		auth.hydrate(
			data.wallet
				? {
						wallet: data.wallet,
						balanceUnits: 0,
						totalWonUnits: 0,
						totalSpentUnits: 0,
						gamesPlayed: 0
					}
				: null,
			data.authorized,
			data.network
		);
	});

	let toggling = $state(false);
	let toggleError = $state<string | null>(null);

	const totals = $derived(data.snapshot?.totals ?? null);
	const treasury = $derived(data.treasury);
	const houseNet = $derived(totals ? totals.settledStakeUnits - totals.totalPayoutUnits : 0);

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
</script>

<main
	class="fixed inset-0 overflow-y-auto bg-ink bg-[radial-gradient(ellipse_at_75%_-10%,rgba(164,92,255,0.13),transparent_55%)]"
>
	<AdminHeader network={data.network} wallet={data.wallet} onrefresh={refresh} />

	<div
		class="mx-auto w-[min(1240px,100%)] px-5 pt-7 pb-15 max-sm:px-3 max-sm:pt-4.5 max-sm:pb-12.5"
	>
		{#if !data.signedIn || !data.authorized}
			<AdminGate
				signedIn={data.signedIn}
				wallet={data.wallet}
				adminWalletConfigured={data.adminWalletConfigured}
				warnings={data.configWarnings}
				onconnect={() => auth.openModal()}
				onswitch={switchWallet}
			/>
		{:else if totals && treasury}
			<TreasuryPanel
				{treasury}
				tokenDecimals={data.tokenDecimals}
				tokenSymbol={data.tokenSymbol}
				{toggling}
				{toggleError}
				ontoggle={toggleGame}
			/>
			{#if data.configWarnings.length}
				<ConfigWarnings warnings={data.configWarnings} />
			{/if}
			<AdminStats {totals} {houseNet} tokenDecimals={data.tokenDecimals} />
			<RecentGames
				games={data.snapshot?.recentGames ?? []}
				durationSeconds={data.durationSeconds}
				stakeAmount={data.stakeAmount}
				tokenDecimals={data.tokenDecimals}
				tokenSymbol={data.tokenSymbol}
			/>
			<RecentActivity
				deposits={data.snapshot?.recentDeposits ?? []}
				withdrawals={data.snapshot?.recentWithdrawals ?? []}
				tokenDecimals={data.tokenDecimals}
			/>
		{/if}
	</div>

	{#if auth.modalOpen}
		<LoginModal {auth} onAuthenticated={refresh} />
	{/if}
</main>
