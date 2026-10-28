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
</script>

<svelte:window onpointerdown={closeOnOutside} onkeydown={closeOnEscape} />

<header class="topbar">
	<a class="brand-link" href={resolve('/')} aria-label="UPUPGO home">
		<Logo />
	</a>

	<div class="right">
		{#if showBalance}
			<button
				type="button"
				class="balance"
				class:demo={mode === 'demo'}
				onclick={() => (mode === 'live' ? deposit() : (menuOpen = !menuOpen))}
				aria-label={mode === 'live' ? 'Deposit SOL' : 'Demo balance'}
			>
				{#if mode === 'demo'}<span class="demo-tag">DEMO</span>{/if}
				<span class="amount">{formatSol(balance)}</span>
				<span class="unit">SOL</span>
				{#if mode === 'live'}<span class="plus" aria-hidden="true">+</span>{/if}
			</button>
		{/if}

		<button
			type="button"
			class="icon-btn"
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

		<div class="account-wrap" bind:this={wrap}>
			<button
				type="button"
				class="account"
				class:connected={Boolean(session)}
				onclick={toggleMenu}
				aria-haspopup="menu"
				aria-expanded={menuOpen}
			>
				{#if session}
					<span class="status-dot"></span>
					<span class="address">{shortWallet(session.wallet)}</span>
				{:else}
					<span>CONNECT</span>
				{/if}
			</button>

			{#if menuOpen}
				<div class="menu" role="menu">
					{#if session}
						<div class="menu-wallet">{shortWallet(session.wallet, 6, 6)}</div>
						{#if mode === 'live'}
							<button type="button" role="menuitem" onclick={deposit}>DEPOSIT</button>
							<button
								type="button"
								role="menuitem"
								onclick={() => {
									menuOpen = false;
									game.openWithdraw();
								}}
							>
								WITHDRAW
							</button>
							<button type="button" role="menuitem" onclick={goDemo}>DEMO MODE</button>
						{:else}
							<button type="button" role="menuitem" onclick={goLive}>GO LIVE</button>
							<button
								type="button"
								role="menuitem"
								onclick={() => {
									menuOpen = false;
									game.resetDemo();
								}}
							>
								RESET DEMO
							</button>
						{/if}
						{#if auth.isAdmin}
							<a role="menuitem" href={resolve('/admin')} onclick={() => (menuOpen = false)}
								>ADMIN</a
							>
						{/if}
						<div class="sep"></div>
						<button
							type="button"
							role="menuitem"
							class="danger"
							onclick={logout}
							disabled={Boolean(game.active)}
						>
							LOG OUT
						</button>
					{:else}
						<button type="button" role="menuitem" onclick={goLive}>LOG IN</button>
						{#if mode === 'demo'}
							<button
								type="button"
								role="menuitem"
								onclick={() => {
									menuOpen = false;
									game.resetDemo();
								}}
							>
								RESET DEMO
							</button>
						{:else}
							<button type="button" role="menuitem" onclick={goDemo}>DEMO</button>
						{/if}
					{/if}
				</div>
			{/if}
		</div>
	</div>
</header>

<style>
	.topbar {
		position: absolute;
		inset: 0 0 auto 0;
		z-index: 30;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: calc(14px + env(safe-area-inset-top, 0px)) 18px 30px;
		background: linear-gradient(
			180deg,
			rgba(5, 3, 12, 0.94) 0%,
			rgba(5, 3, 12, 0.6) 55%,
			transparent 100%
		);
		pointer-events: none;
	}
	.topbar > * {
		pointer-events: auto;
	}
	.brand-link {
		color: inherit;
		text-decoration: none;
		outline-offset: 6px;
	}
	.right {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.balance {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		padding: 8px 12px;
		border-radius: 999px;
		border: 1px solid rgba(61, 255, 192, 0.25);
		background: rgba(6, 3, 15, 0.6);
		box-shadow: inset 0 0 18px rgba(61, 255, 192, 0.06);
		cursor: pointer;
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.balance:hover {
		border-color: rgba(61, 255, 192, 0.5);
		box-shadow: 0 0 20px rgba(61, 255, 192, 0.12);
	}
	.balance.demo {
		border-color: rgba(34, 232, 255, 0.3);
	}
	.amount {
		font-family: var(--font-display);
		font-variant-numeric: tabular-nums;
		font-size: 16px;
		font-weight: 700;
		letter-spacing: 0.04em;
		color: #f2fff9;
	}
	.unit {
		font-size: 9px;
		letter-spacing: 0.18em;
		color: var(--muted);
	}
	.demo-tag {
		font-size: 8px;
		letter-spacing: 0.2em;
		color: var(--ice);
		border: 1px solid rgba(34, 232, 255, 0.35);
		border-radius: 999px;
		padding: 2px 5px;
		margin-right: 2px;
	}
	.plus {
		font-size: 14px;
		color: var(--neon);
		line-height: 1;
		margin-left: 2px;
	}
	.icon-btn {
		width: 38px;
		height: 38px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(6, 3, 15, 0.5);
		color: var(--muted-strong);
		cursor: pointer;
		transition:
			color 0.2s,
			border-color 0.2s;
	}
	.icon-btn:hover {
		color: var(--neon);
		border-color: rgba(61, 255, 192, 0.35);
	}
	.icon-btn svg {
		width: 18px;
		height: 18px;
	}
	.account-wrap {
		position: relative;
	}
	.account {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 38px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		background: rgba(6, 3, 15, 0.55);
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.18em;
		color: var(--muted-strong);
		cursor: pointer;
		transition:
			border-color 0.2s,
			color 0.2s;
	}
	.account:hover {
		color: #fff;
		border-color: rgba(164, 92, 255, 0.4);
	}
	.account.connected {
		color: #e9ecff;
		border-color: rgba(164, 92, 255, 0.28);
	}
	.status-dot {
		width: 6px;
		height: 6px;
		border-radius: 999px;
		background: var(--neon);
		box-shadow: 0 0 8px var(--neon);
	}
	.address {
		font-family: var(--font-display);
		letter-spacing: 0.08em;
		font-size: 11px;
	}
	.menu {
		position: absolute;
		top: calc(100% + 8px);
		right: 0;
		min-width: 190px;
		padding: 6px;
		border-radius: 14px;
		border: 1px solid rgba(164, 92, 255, 0.25);
		background: rgba(8, 5, 20, 0.97);
		backdrop-filter: blur(16px);
		box-shadow:
			0 18px 60px rgba(0, 0, 0, 0.65),
			0 0 30px rgba(164, 92, 255, 0.08);
		display: flex;
		flex-direction: column;
		animation: menu-in 0.14s ease-out;
	}
	@keyframes menu-in {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	.menu-wallet {
		padding: 8px 10px 10px;
		font-size: 10px;
		letter-spacing: 0.12em;
		color: var(--muted);
		border-bottom: 1px solid rgba(255, 255, 255, 0.07);
		margin-bottom: 4px;
	}
	.menu button,
	.menu a {
		display: block;
		width: 100%;
		padding: 10px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: #dfe2f7;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.18em;
		text-align: left;
		text-decoration: none;
		cursor: pointer;
	}
	.menu button:hover,
	.menu a:hover {
		background: rgba(164, 92, 255, 0.14);
		color: #fff;
	}
	.menu button:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
	.menu .danger {
		color: var(--hot);
	}
	.sep {
		height: 1px;
		margin: 4px 6px;
		background: rgba(255, 255, 255, 0.07);
	}
	@media (max-width: 640px) {
		.topbar {
			padding: calc(10px + env(safe-area-inset-top, 0px)) 12px 26px;
		}
		.unit {
			display: none;
		}
		.balance {
			padding: 7px 10px;
		}
		.amount {
			font-size: 14px;
		}
		.icon-btn {
			width: 34px;
			height: 34px;
		}
		.account {
			height: 34px;
			padding: 0 10px;
		}
	}
</style>
