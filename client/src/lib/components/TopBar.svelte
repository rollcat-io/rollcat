<script lang="ts">
	import { useGameContext } from '#lib/game/context';
	import Avatar from './Avatar.svelte';
	import AccountMenu from './topbar/AccountMenu.svelte';
	import SocialLinks from './topbar/SocialLinks.svelte';
	import SoundToggle from './topbar/SoundToggle.svelte';
	import TopStats from './topbar/TopStats.svelte';

	const { auth, game } = useGameContext();

	let menuOpen = $state(false);
	let wrap = $state<HTMLDivElement | null>(null);

	const mode = $derived(game.mode);
	const demoOnly = $derived(game.demoOnly);
	const session = $derived(auth.session);
	const showAccount = $derived(!demoOnly && (Boolean(session) || mode === 'demo'));

	function toggleMenu(): void {
		menuOpen = !menuOpen;
	}

	function closeOnOutside(event: PointerEvent): void {
		if (!menuOpen) return;
		if (wrap && !wrap.contains(event.target as Node)) menuOpen = false;
	}

	function closeOnEscape(event: KeyboardEvent): void {
		if (event.key === 'Escape') menuOpen = false;
	}
</script>

<svelte:window onpointerdown={closeOnOutside} onkeydown={closeOnEscape} />

<header class="pointer-events-none absolute inset-x-0 top-0 flex flex-col">
	{#if !demoOnly}
		<TopStats />
	{/if}

	<div
		class="relative z-30 flex items-center justify-end gap-3 bg-[linear-gradient(180deg,rgba(5,3,12,0.94)_0%,rgba(5,3,12,0.6)_55%,transparent_100%)] px-4.5 pb-7.5 max-sm:gap-2 max-sm:px-3 max-sm:pb-6.5 {demoOnly
			? 'pt-[calc(14px+env(safe-area-inset-top,0px))] max-sm:pt-[calc(10px+env(safe-area-inset-top,0px))]'
			: 'pt-3.5 max-sm:pt-2.5'}"
	>
		<div class="pointer-events-auto flex items-center gap-2">
			<SocialLinks />
			<SoundToggle />

			{#if demoOnly}
				<button
					type="button"
					class="inline-flex h-9.5 cursor-pointer items-center rounded-full border border-ice/28 bg-panel/55 px-3.5 text-[10px] font-semibold tracking-[0.18em] text-muted-strong transition-colors hover:border-ice/55 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 max-sm:h-8.5 max-sm:px-2.5"
					onclick={() => game.resetDemo()}
					disabled={Boolean(game.active)}
					aria-label="Reset demo balance"
				>
					RESET
				</button>
			{/if}

			{#if showAccount}
				<div class="relative" bind:this={wrap}>
					<button
						type="button"
						class="inline-flex h-9.5 cursor-pointer items-center gap-1.75 rounded-full border bg-panel/55 px-3.5 text-[10px] font-semibold tracking-[0.18em] transition-colors hover:border-violet/40 hover:text-white max-sm:h-8.5 max-sm:px-2.5 {session
							? 'border-violet/28 text-[#e9ecff]'
							: 'border-white/12 text-muted-strong'}"
						onclick={toggleMenu}
						aria-haspopup="menu"
						aria-expanded={menuOpen}
					>
						{#if session}
							<span class="size-1.5 rounded-full bg-neon shadow-[0_0_8px_var(--color-neon)]"></span>
							<Avatar
								seed={session.name}
								avatar={session.avatar}
								size={17}
								class="ring-1 ring-violet/45"
							/>
							<span class="max-w-28 truncate font-display text-[11px] tracking-[0.08em]"
								>{session.name}</span
							>
						{:else}
							<span>LOG IN</span>
						{/if}
					</button>

					{#if menuOpen}
						<AccountMenu
							{session}
							{mode}
							isAdmin={auth.isAdmin}
							onclose={() => (menuOpen = false)}
						/>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</header>
