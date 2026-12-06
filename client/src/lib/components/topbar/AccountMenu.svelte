<script lang="ts">
	import { resolve } from '$app/paths';
	import type { GameMode, SessionUser } from '#lib/game/types';
	import { shortWallet } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Avatar from '../Avatar.svelte';

	let {
		session,
		mode,
		isAdmin,
		onclose
	}: {
		session: SessionUser | null;
		mode: GameMode | null;
		isAdmin: boolean;
		onclose: () => void;
	} = $props();

	const { auth, game } = useGameContext();

	const menuItemBase =
		'block w-full cursor-pointer rounded-lg border-0 bg-transparent px-2.5 py-2.5 text-left text-[10px] font-semibold tracking-[0.18em] no-underline transition-colors hover:bg-violet/15 disabled:cursor-not-allowed disabled:opacity-35';
	const menuItem = `${menuItemBase} text-[#dfe2f7] hover:text-white`;
	const dangerItem = `${menuItemBase} text-hot hover:text-hot`;

	function goLive(): void {
		onclose();
		if (session) game.setMode('live');
		else auth.openModal();
	}

	function goDemo(): void {
		onclose();
		game.setMode('demo');
	}

	function editProfile(): void {
		onclose();
		auth.openProfile();
	}

	function openInvite(): void {
		onclose();
		auth.openInvite();
	}

	function connectWallet(): void {
		onclose();
		auth.openModal();
	}

	function resetDemo(): void {
		onclose();
		game.resetDemo();
	}

	async function logout(): Promise<void> {
		onclose();
		await game.logout();
	}
</script>

<div
	class="absolute top-[calc(100%+8px)] right-0 flex min-w-47.5 animate-menu-in flex-col rounded-[14px] border border-violet/25 bg-[#080514]/97 p-1.5 shadow-[0_18px_60px_rgba(0,0,0,0.65),0_0_30px_rgba(164,92,255,0.08)] backdrop-blur-lg"
	role="menu"
>
	{#if session}
		<div class="mb-1 flex items-center gap-2 border-b border-white/7 px-2.5 pt-2 pb-2.5">
			<Avatar seed={session.name} avatar={session.avatar} size={22} class="ring-1 ring-white/12" />
			<div class="min-w-0">
				<div class="truncate font-display text-[11px] tracking-[0.04em] text-[#e9ecff]">
					{session.name}
				</div>
				<div class="text-[9px] tracking-[0.12em] text-muted">
					{session.wallet ? shortWallet(session.wallet, 4, 4) : 'GUEST'}
				</div>
			</div>
		</div>
		{#if !session.registered}
			<div class="mx-2.5 mb-1 text-[8px] leading-[1.5] tracking-[0.14em] text-muted">
				DEPOSIT SOL OR CLAIM AN INVITE TO CREATE AN ACCOUNT.
			</div>
		{/if}
		{#if !session.wallet}
			<button type="button" role="menuitem" class={menuItem} onclick={connectWallet}>
				CONNECT WALLET
			</button>
		{/if}
		<button
			type="button"
			role="menuitem"
			class={menuItem}
			onclick={editProfile}
			disabled={!session.registered}
		>
			EDIT PROFILE
		</button>
		<button
			type="button"
			role="menuitem"
			class={menuItem}
			onclick={openInvite}
			disabled={!session.registered}
		>
			INVITE
		</button>
		<div class="mx-1.5 my-1 h-px bg-white/7"></div>
		{#if mode === 'live'}
			<button type="button" role="menuitem" class={menuItem} onclick={goDemo}>DEMO MODE</button>
		{:else}
			<button type="button" role="menuitem" class={menuItem} onclick={goLive}>GO LIVE</button>
			<button type="button" role="menuitem" class={menuItem} onclick={resetDemo}>RESET DEMO</button>
		{/if}
		{#if isAdmin}
			<a role="menuitem" class={menuItem} href={resolve('/admin')} onclick={() => onclose()}
				>ADMIN</a
			>
		{/if}
		<div class="mx-1.5 my-1 h-px bg-white/7"></div>
		<button
			type="button"
			role="menuitem"
			class={dangerItem}
			onclick={logout}
			disabled={Boolean(game.active)}
		>
			LOG OUT
		</button>
	{:else}
		<button type="button" role="menuitem" class={menuItem} onclick={goLive}>LOG IN</button>
		{#if mode === 'demo'}
			<button type="button" role="menuitem" class={menuItem} onclick={resetDemo}>RESET DEMO</button>
		{:else}
			<button type="button" role="menuitem" class={menuItem} onclick={goDemo}>DEMO</button>
		{/if}
	{/if}
</div>
