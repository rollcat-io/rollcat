<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		SET_GAME_ENABLED_MUTATION,
		SET_REFERRAL_FEE_BPS_MUTATION,
		SET_WITHDRAW_FEE_BPS_MUTATION
	} from '#lib/api/documents';
	import { gql } from '#lib/api/graphql';
	import { untrack } from 'svelte';
	import type { PageData } from './$types';
	import AdminGate from '#lib/components/admin/AdminGate.svelte';
	import AdminHeader from '#lib/components/admin/AdminHeader.svelte';
	import AdminStats from '#lib/components/admin/AdminStats.svelte';
	import ConfigWarnings from '#lib/components/admin/ConfigWarnings.svelte';
	import FeePanel from '#lib/components/admin/FeePanel.svelte';
	import RecentActivity from '#lib/components/admin/RecentActivity.svelte';
	import RecentGames from '#lib/components/admin/RecentGames.svelte';
	import TreasuryPanel from '#lib/components/admin/TreasuryPanel.svelte';
	import LoginModal from '#lib/components/LoginModal.svelte';
	import { AuthStore } from '#lib/stores/auth.svelte';

	let { data }: { data: PageData } = $props();

	const auth = new AuthStore();
	untrack(() => {
		auth.hydrate(data.session, data.authorized, data.network);
	});

	let toggling = $state(false);
	let toggleError = $state<string | null>(null);
	let loggingOut = $state(false);
	let savingFee = $state(false);
	let feeError = $state<string | null>(null);
	let savingReferral = $state(false);
	let referralError = $state<string | null>(null);

	const totals = $derived(data.snapshot?.totals ?? null);
	const treasury = $derived(data.treasury);
	const houseNet = $derived(
		totals
			? totals.settledStakeUnits -
					totals.totalPayoutUnits -
					totals.referralPaidSolUnits +
					totals.withdrawalFeesUnits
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

	async function logout(): Promise<void> {
		if (loggingOut) return;
		loggingOut = true;
		try {
			await auth.logout();
			await goto(resolve('/'));
		} finally {
			loggingOut = false;
		}
	}

	async function toggleGame(): Promise<void> {
		if (!treasury) return;
		toggling = true;
		toggleError = null;
		try {
			await gql(SET_GAME_ENABLED_MUTATION, { enabled: treasury.paused });
			await invalidateAll();
		} catch (error) {
			toggleError = error instanceof Error ? error.message : 'Could not update settings';
		} finally {
			toggling = false;
		}
	}

	async function saveFee(bps: number): Promise<void> {
		savingFee = true;
		feeError = null;
		try {
			await gql(SET_WITHDRAW_FEE_BPS_MUTATION, { bps });
			await invalidateAll();
		} catch (error) {
			feeError = error instanceof Error ? error.message : 'Could not update the fee';
		} finally {
			savingFee = false;
		}
	}

	async function saveReferralFee(bps: number): Promise<void> {
		savingReferral = true;
		referralError = null;
		try {
			await gql(SET_REFERRAL_FEE_BPS_MUTATION, { bps });
			await invalidateAll();
		} catch (error) {
			referralError = error instanceof Error ? error.message : 'Could not update the referral fee';
		} finally {
			savingReferral = false;
		}
	}
</script>

<svelte:head>
	<title>ROLLCAT ADMIN</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main
	class="fixed inset-0 overflow-y-auto bg-ink bg-[radial-gradient(ellipse_at_75%_-10%,rgba(164,92,255,0.13),transparent_55%)] font-sans"
>
	<AdminHeader
		network={data.network}
		wallet={data.wallet}
		onrefresh={refresh}
		onlogout={logout}
		{loggingOut}
	/>

	<div
		class="mx-auto w-[min(1320px,100%)] px-6 pt-7 pb-15 max-sm:px-3.5 max-sm:pt-4.5 max-sm:pb-12.5"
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
				decimals={data.decimals}
				{toggling}
				{toggleError}
				ontoggle={toggleGame}
			/>
			{#key data.withdrawFeeBps}
				<FeePanel
					feeBps={data.withdrawFeeBps}
					minWithdrawFee={data.withdrawFee}
					decimals={data.decimals}
					saving={savingFee}
					error={feeError}
					onsave={saveFee}
				/>
			{/key}
			{#key data.referralFeeBps}
				<FeePanel
					title="REFERRAL FEE"
					note="share of losing stakes"
					buttonLabel="UPDATE FEE"
					feeBps={data.referralFeeBps}
					decimals={data.decimals}
					saving={savingReferral}
					error={referralError}
					onsave={saveReferralFee}
				/>
			{/key}
			{#if data.configWarnings.length}
				<ConfigWarnings warnings={data.configWarnings} />
			{/if}
			<AdminStats {totals} {houseNet} decimals={data.decimals} />
			<RecentGames
				games={data.snapshot?.recentGames ?? []}
				durationSeconds={data.durationSeconds}
				stakeAmount={data.stakeAmount}
				decimals={data.decimals}
			/>
			<RecentActivity
				deposits={data.snapshot?.recentDeposits ?? []}
				withdrawals={data.snapshot?.recentWithdrawals ?? []}
				decimals={data.decimals}
			/>
		{/if}
	</div>

	{#if auth.modalOpen}
		<LoginModal {auth} onAuthenticated={refresh} walletOnly />
	{/if}
</main>
