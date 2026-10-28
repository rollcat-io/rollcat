<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatSol, shortWallet } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Logo from './Logo.svelte';

	const { auth, game, sound } = useGameContext();

	let menuOpen = $state(false);
	let wrap = $state<HTMLDivElement | null>(null);

	const balance = $derived(game.balanceLamports);
	const mode = $derived(game.mode);
	const session = $derived(auth.session);
	const showBalance = $derived(Boolean(mode));

	function toggleMenu(): void {
		if (session || mode === 'demo') {
			menuOpen = !menuOpen;
			return;
		}
		auth.openModal();
	}

	function closeOnOutside(event: PointerEvent): void {
		if (!menuOpen) return;
		if (wrap && !wrap.contains(event.target as Node)) menuOpen = false;
	}

	function closeOnEscape(event: KeyboardEvent): void {
		if (event.key === 'Escape') menuOpen = false;
	}

	async function logout(): Promise<void> {
		menuOpen = false;
		await game.logout();
	}

	function goLive(): void {
		menuOpen = false;
		if (session) game.setMode('live');
		else auth.openModal();
	}

	function goDemo(): void {
		menuOpen = false;
		game.setMode('demo');
	}

	function deposit(): void {
		menuOpen = false;
		game.openDeposit();
	}

	const menuItemBase =
		'block w-full cursor-pointer rounded-lg border-0 bg-transparent px-2.5 py-2.5 text-left text-[10px] font-semibold tracking-[0.18em] no-underline transition-colors hover:bg-violet/15 disabled:cursor-not-allowed disabled:opacity-35';
	const menuItem = `${menuItemBase} text-[#dfe2f7] hover:text-white`;
	const dangerItem = `${menuItemBase} text-hot hover:text-hot`;
</script>

<svelte:window onpointerdown={closeOnOutside} onkeydown={closeOnEscape} />

<header
	class="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 bg-[linear-gradient(180deg,rgba(5,3,12,0.94)_0%,rgba(5,3,12,0.6)_55%,transparent_100%)] px-[18px] pt-[calc(14px_+_env(safe-area-inset-top,0px))] pb-[30px] max-sm:gap-2 max-sm:px-3 max-sm:pt-[calc(10px_+_env(safe-area-inset-top,0px))] max-sm:pb-[26px]"
>
	<a
		class="pointer-events-auto text-inherit no-underline [outline-offset:6px]"
		href={resolve('/')}
		aria-label="UPUPGO home"
	>
		<Logo />
	</a>

	<div class="pointer-events-auto flex items-center gap-2">
		{#if showBalance}
			<button
				type="button"
				class="inline-flex cursor-pointer items-baseline gap-1.5 rounded-full border bg-panel/60 px-3 py-2 shadow-[inset_0_0_18px_rgba(61,255,192,0.06)] transition-[border-color,box-shadow] hover:border-neon/50 hover:shadow-[0_0_20px_rgba(61,255,192,0.12)] max-sm:px-2.5 max-sm:py-[7px] {mode ===
				'demo'
					? 'border-ice/30'
					: 'border-neon/25'}"
				onclick={() => (mode === 'live' ? deposit() : (menuOpen = !menuOpen))}
				aria-label={mode === 'live' ? 'Deposit SOL' : 'Demo balance'}
			>
				{#if mode === 'demo'}<span
						class="mr-0.5 rounded-full border border-ice/35 px-[5px] py-0.5 text-[8px] tracking-[0.2em] text-ice"
						>DEMO</span
					>{/if}
				<span
					class="font-display text-base font-bold tracking-[0.04em] text-[#f2fff9] tabular-nums max-sm:text-sm"
					>{formatSol(balance)}</span
				>
				<span class="text-[9px] tracking-[0.18em] text-muted max-sm:hidden">SOL</span>
				{#if mode === 'live'}<span class="ml-0.5 text-sm leading-none text-neon" aria-hidden="true"
						>+</span
					>{/if}
			</button>
		{/if}

		<button
			type="button"
			class="grid size-[38px] cursor-pointer place-items-center rounded-full border border-white/10 bg-panel/50 text-muted-strong transition-colors hover:border-neon/35 hover:text-neon max-sm:size-[34px] [&_svg]:size-[18px]"
			onclick={() => sound.toggle()}
			aria-label={sound.enabled ? 'Mute sound' : 'Enable sound'}
			title={sound.enabled ? 'Mute sound' : 'Enable sound'}
		>
			{#if sound.enabled}
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
					<path
						d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
					/>
				</svg>
			{:else}
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
					<path
						d="m17 9 4 6m0-6-4 6"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
					/>
				</svg>
			{/if}
		</button>

		<div class="relative" bind:this={wrap}>
			<button
				type="button"
				class="inline-flex h-[38px] cursor-pointer items-center gap-[7px] rounded-full border bg-panel/55 px-3.5 text-[10px] font-semibold tracking-[0.18em] transition-colors hover:border-violet/40 hover:text-white max-sm:h-[34px] max-sm:px-2.5 {session
					? 'border-violet/[0.28] text-[#e9ecff]'
					: 'border-white/[0.12] text-muted-strong'}"
				onclick={toggleMenu}
				aria-haspopup="menu"
				aria-expanded={menuOpen}
			>
				{#if session}
					<span class="size-1.5 rounded-full bg-neon shadow-[0_0_8px_var(--color-neon)]"></span>
					<span class="font-display text-[11px] tracking-[0.08em]"
						>{shortWallet(session.wallet)}</span
					>
				{:else}
					<span>CONNECT</span>
				{/if}
			</button>

			{#if menuOpen}
				<div
					class="absolute top-[calc(100%_+_8px)] right-0 flex min-w-[190px] animate-menu-in flex-col rounded-[14px] border border-violet/25 bg-[#080514]/[0.97] p-1.5 shadow-[0_18px_60px_rgba(0,0,0,0.65),0_0_30px_rgba(164,92,255,0.08)] backdrop-blur-[16px]"
					role="menu"
				>
					{#if session}
						<div
							class="mb-1 border-b border-white/[0.07] px-2.5 pt-2 pb-2.5 text-[10px] tracking-[0.12em] text-muted"
						>
							{shortWallet(session.wallet, 6, 6)}
						</div>
						{#if mode === 'live'}
							<button type="button" role="menuitem" class={menuItem} onclick={deposit}
								>DEPOSIT</button
							>
							<button
								type="button"
								role="menuitem"
								class={menuItem}
								onclick={() => {
									menuOpen = false;
									game.openWithdraw();
								}}
							>
								WITHDRAW
							</button>
							<button type="button" role="menuitem" class={menuItem} onclick={goDemo}
								>DEMO MODE</button
							>
						{:else}
							<button type="button" role="menuitem" class={menuItem} onclick={goLive}
								>GO LIVE</button
							>
							<button
								type="button"
								role="menuitem"
								class={menuItem}
								onclick={() => {
									menuOpen = false;
									game.resetDemo();
								}}
							>
								RESET DEMO
							</button>
						{/if}
						{#if auth.isAdmin}
							<a
								role="menuitem"
								class={menuItem}
								href={resolve('/admin')}
								onclick={() => (menuOpen = false)}>ADMIN</a
							>
						{/if}
						<div class="mx-1.5 my-1 h-px bg-white/[0.07]"></div>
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
							<button
								type="button"
								role="menuitem"
								class={menuItem}
								onclick={() => {
									menuOpen = false;
									game.resetDemo();
								}}
							>
								RESET DEMO
							</button>
						{:else}
							<button type="button" role="menuitem" class={menuItem} onclick={goDemo}>DEMO</button>
						{/if}
					{/if}
				</div>
			{/if}
		</div>
	</div>
</header>
