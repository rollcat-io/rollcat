<script lang="ts">
	import { LAST_GAME_OVERLAY_SECONDS } from '$app/env/public';
	import arbitrumIcon from '#lib/assets/arbitrum-icon.png';
	import coingeckoIcon from '#lib/assets/coingecko-icon.png';
	import openseaIcon from '#lib/assets/opensea-icon.png';
	import solanaIcon from '#lib/assets/solana-icon.svg';
	import superteamIcon from '#lib/assets/superteam-icon.png';
	import xIcon from '#lib/assets/x-icon.svg';
	import { formatTokenAmount, isFlatline } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import type { RecentRoll } from '#lib/game/types';
	import Avatar from './Avatar.svelte';

	const { game } = useGameContext();

	interface NewsItem {
		id: string;
		text: string;
		icon: string;
	}

	const NEWS: NewsItem[] = [
		{
			id: 'coingecko',
			text: 'COINGECKO API HACKATHON: 5000 PROJECTS, 900 ARE "AI TRADING BOT"',
			icon: coingeckoIcon
		},
		{
			id: 'post-quantum',
			text: 'POST-QUANTUM UPGRADE LIVE; USER STILL LOST SEED PHRASE TO A GOOGLE DOC',
			icon: solanaIcon
		},
		{
			id: 'superteam',
			text: 'SUPERTEAM MEMBER ADDS "HACKATHON WINNER" TO BIO, REMOVES "UNEMPLOYED"',
			icon: superteamIcon
		},
		{
			id: 'nft-lambo',
			text: "DEV'S NFT WAS WORTH A LAMBO; NOW IT'S WORTH A MOTORCYCLE",
			icon: openseaIcon
		},
		{
			id: 'arbitrum',
			text: 'ARBITRUM DOWN 90%; CEO LAUNCHES ONE MORE CHAIN',
			icon: arbitrumIcon
		},
		{
			id: 'bogdanoff',
			text: 'RUMOR: BOGDANOFF BEHIND MARKET CRASH',
			icon: xIcon
		}
	];

	const decimals = $derived(game.config?.decimals ?? 9);
	const nowSeconds = $derived(Math.floor(game.now / 1000));

	const feed = $derived.by(() => {
		const settled = game.recentGames
			.filter((roll) => roll.status === 'won' || roll.status === 'lost')
			.slice(0, 10);
		if (!settled.length) return [];
		const items = [...settled];
		while (items.length < 8) items.push(...settled);
		return items;
	});

	const duration = $derived(Math.max(60, Math.round(feed.length * 6)));

	const newestSettled = $derived(
		game.recentGames.find((roll) => roll.status === 'won' || roll.status === 'lost') ?? null
	);

	let initialized = false;
	let newestSeen: string | null = null;
	let overlayRoll = $state<RecentRoll | null>(null);
	let overlayUntil = $state(0);

	const overlay = $derived(overlayRoll && game.now < overlayUntil ? overlayRoll : null);

	$effect(() => {
		const newest = newestSettled;
		if (game.demoOnly) return;
		// The first snapshot is history, not a fresh settlement.
		if (!initialized) {
			initialized = true;
			newestSeen = newest?.id ?? null;
			return;
		}
		if (!newest || newest.id === newestSeen) return;
		newestSeen = newest.id;
		if (LAST_GAME_OVERLAY_SECONDS <= 0) return;
		overlayRoll = newest;
		overlayUntil = game.now + LAST_GAME_OVERLAY_SECONDS * 1000;
	});

	// Fake headlines do not live in the scrolling loop. Instead, one randomly
	// chosen story occasionally slams into the overlay, then goes away.
	const NEWS_FLASH_MS = 7000;
	const NEWS_MIN_GAP_MS = 15_000;
	const NEWS_MAX_GAP_MS = 35_000;

	let newsItem = $state<NewsItem | null>(null);
	let newsUntil = $state(0);
	let lastNewsIndex = -1;

	const newsOverlay = $derived(newsItem && game.now < newsUntil ? newsItem : null);

	$effect(() => {
		if (game.demoOnly || LAST_GAME_OVERLAY_SECONDS <= 0) return;

		let disposed = false;
		let gapTimer: ReturnType<typeof setTimeout> | undefined;
		let flashTimer: ReturnType<typeof setTimeout> | undefined;

		function flashNews(): void {
			let index = Math.floor(Math.random() * NEWS.length);
			if (index === lastNewsIndex) index = (index + 1) % NEWS.length;
			lastNewsIndex = index;
			newsItem = NEWS[index];
			newsUntil = game.now + NEWS_FLASH_MS;
			flashTimer = setTimeout(() => {
				if (!disposed) newsItem = null;
			}, NEWS_FLASH_MS);
		}

		function scheduleNews(): void {
			const gap = NEWS_MIN_GAP_MS + Math.random() * (NEWS_MAX_GAP_MS - NEWS_MIN_GAP_MS);
			gapTimer = setTimeout(() => {
				if (disposed) return;
				flashNews();
				scheduleNews();
			}, gap);
		}

		scheduleNews();

		return () => {
			disposed = true;
			if (gapTimer) clearTimeout(gapTimer);
			if (flashTimer) clearTimeout(flashTimer);
		};
	});

	function outcome(roll: RecentRoll): string {
		if (roll.status === 'won') return 'doubled';
		if (isFlatline(roll.status, roll.startPrice, roll.endPrice)) return 'flatlined';
		return 'got rugged';
	}

	function outcomeClass(roll: RecentRoll): string {
		if (roll.status === 'won') return 'text-[#0a7d3e]';
		if (isFlatline(roll.status, roll.startPrice, roll.endPrice)) return 'text-[#a86b00]';
		return 'text-[#c40000]';
	}

	function timeAgo(settledAt: number | null, endTs: number): string {
		const seconds = Math.max(0, nowSeconds - (settledAt ?? endTs));
		if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'} ago`;
		const minutes = Math.floor(seconds / 60);
		if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
		const hours = Math.floor(minutes / 60);
		if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
		const days = Math.floor(hours / 24);
		return `${days} day${days === 1 ? '' : 's'} ago`;
	}
</script>

{#if !game.demoOnly}
	<div
		class="pointer-events-none absolute inset-x-0 bottom-0 z-30 border-t-2 border-[#0b3d91] bg-white pb-[env(safe-area-inset-bottom,0px)] shadow-[inset_0_-3px_0_#0b3d91,0_-16px_36px_rgba(0,0,0,0.5)]"
		role="region"
		aria-label="Breaking news: recent rolls and headlines"
	>
		<div class="flex h-10 items-stretch max-sm:h-8">
			<div
				class="relative flex shrink-0 items-center overflow-hidden bg-[linear-gradient(90deg,#9d0000_0%,#e00000_55%,#ff1a1a_100%)] pr-3 pl-4 text-white max-sm:pr-2 max-sm:pl-2.5"
			>
				<span
					class="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.9)_0_2px,transparent_2px_5px)]"
					aria-hidden="true"
				></span>
				<span class="flex flex-col justify-center font-sans leading-none uppercase italic">
					<span
						class="text-[8px] font-bold tracking-[0.24em] text-white/85 max-sm:text-[6px] max-sm:tracking-[0.16em]"
						>BREAKING</span
					>
					<span
						class="mt-0.5 text-[15px] font-black tracking-[0.02em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] max-sm:mt-0 max-sm:text-[11px]"
						>NEWS</span
					>
				</span>
				<span
					class="mt-1 ml-2 self-start rounded-[2px] bg-[#ffd400] px-1 py-0.5 font-sans text-[6px] font-black tracking-[0.12em] text-black max-sm:hidden"
					>LIVE</span
				>
			</div>

			<div class="relative min-w-0 flex-1 bg-white">
				<div
					class="absolute inset-0 overflow-hidden [mask-image:linear-gradient(90deg,#000_94%,transparent)]"
				>
					{#if feed.length}
						<div
							class="flex h-full w-max animate-news-scroll items-center motion-reduce:animate-none"
							style:animation-duration={`${duration}s`}
							aria-hidden="true"
						>
							{#each [0, 1] as copy (copy)}
								<div class="flex h-full shrink-0 items-center">
									{#each feed as roll, index (roll.id + '-' + copy + '-' + index)}
										<div
											class="flex shrink-0 items-center gap-2 px-3.5 text-[10px] font-bold text-[#0a0a0c] uppercase sm:text-[11px]"
										>
											<span
												class="text-[14px] leading-none font-black sm:text-[16px] {roll.status ===
												'won'
													? 'text-[#0a7d3e]'
													: 'text-[#c40000]'}"
												aria-hidden="true">{roll.status === 'won' ? '▲' : '▼'}</span
											>
											<Avatar
												seed={roll.name}
												avatar={roll.avatar}
												size={24}
												class="ring-1 ring-black/15"
											/>
											<span class="font-black">{roll.name}</span>
											<span>rolled {formatTokenAmount(roll.stakeUnits, decimals)} and</span>
											<span class={outcomeClass(roll)}>{outcome(roll)}</span>
											<span class="font-semibold text-black/45"
												>{timeAgo(roll.settledAt, roll.endTs)}</span
											>
										</div>
										<span class="size-1 shrink-0 rounded-full bg-[#d50f0f]"></span>
									{/each}
								</div>
							{/each}
						</div>
					{:else}
						<div
							class="flex h-full items-center px-3.5 text-[10px] font-bold text-black/30 uppercase"
						>
							—
						</div>
					{/if}
				</div>

				{#if newsOverlay}
					{#key newsOverlay.id}
						<div
							class="absolute inset-0 z-10 flex animate-news-slam items-center overflow-hidden border-r-2 border-[#0b3d91] bg-[linear-gradient(100deg,#ffeded_0%,#ffffff_42%)] shadow-[inset_0_-3px_0_#e00000] motion-reduce:animate-none sm:right-auto sm:shadow-[inset_0_-3px_0_#e00000,6px_0_16px_rgba(0,0,0,0.25)]"
							aria-live="polite"
						>
							<span
								class="pointer-events-none absolute inset-0 animate-news-flash bg-[#e00000] opacity-0 motion-reduce:animate-none"
								aria-hidden="true"
							></span>
							<span
								class="pointer-events-none absolute inset-y-0 left-0 w-1 bg-[#e00000]"
								aria-hidden="true"
							></span>
							<span
								class="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] animate-news-stripes bg-[repeating-linear-gradient(135deg,#e00000_0_5px,#ffffff_5px_10px)] motion-reduce:animate-none"
								aria-hidden="true"
							></span>
							<div
								class="relative flex h-full min-w-0 flex-1 items-center gap-2 pr-2.5 pl-2.5 sm:pl-0"
							>
								<span
									class="hidden h-full shrink-0 items-center bg-[#e00000] px-2 font-sans text-[8px] font-black tracking-[0.16em] whitespace-nowrap text-white uppercase sm:flex"
									>JUST IN</span
								>
								<img
									src={newsOverlay.icon}
									alt=""
									width={32}
									height={32}
									class="block size-8 shrink-0 rounded-full object-cover ring-2 ring-black/10"
									draggable="false"
								/>
								<div class="flex min-w-0 flex-1 items-center gap-2">
									<span
										class="shrink-0 rounded-[2px] bg-[#e00000] px-1 py-0.5 text-[8px] leading-none font-black tracking-[0.08em] text-white"
										>NEWS</span
									>
									<span
										class="line-clamp-2 min-w-0 flex-1 text-[10px] leading-[1.15] font-black text-[#0a0a0c] uppercase sm:text-[11px]"
										>{newsOverlay.text}</span
									>
								</div>
							</div>
						</div>
					{/key}
				{:else if overlay}
					{#key overlay.id}
						<div
							class="absolute inset-0 z-10 flex animate-news-slam items-center overflow-hidden border-r-2 border-[#0b3d91] bg-[linear-gradient(100deg,#ffeded_0%,#ffffff_42%)] shadow-[inset_0_-3px_0_#e00000] motion-reduce:animate-none sm:right-auto sm:shadow-[inset_0_-3px_0_#e00000,6px_0_16px_rgba(0,0,0,0.25)]"
							aria-live="polite"
						>
							<span
								class="pointer-events-none absolute inset-0 animate-news-flash bg-[#e00000] opacity-0 motion-reduce:animate-none"
								aria-hidden="true"
							></span>
							<span
								class="pointer-events-none absolute inset-y-0 left-0 w-1 bg-[#e00000]"
								aria-hidden="true"
							></span>
							<span
								class="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] animate-news-stripes bg-[repeating-linear-gradient(135deg,#e00000_0_5px,#ffffff_5px_10px)] motion-reduce:animate-none"
								aria-hidden="true"
							></span>
							<div class="relative flex h-full min-w-0 items-center gap-2 pr-2.5 pl-2.5 sm:pl-0">
								<span
									class="hidden h-full shrink-0 items-center bg-[#e00000] px-2 font-sans text-[8px] font-black tracking-[0.16em] whitespace-nowrap text-white uppercase sm:flex"
									>JUST IN</span
								>
								<span
									class="text-[22px] leading-none font-black sm:text-[24px] {overlay.status ===
									'won'
										? 'text-[#0a7d3e]'
										: 'text-[#c40000]'}"
									aria-hidden="true">{overlay.status === 'won' ? '▲' : '▼'}</span
								>
								<Avatar
									seed={overlay.name}
									avatar={overlay.avatar}
									size={32}
									class="ring-2 ring-black/10"
								/>
								<div
									class="flex min-w-0 flex-col justify-center leading-none sm:flex-row sm:items-baseline sm:gap-1.5"
								>
									<div
										class="flex min-w-0 items-baseline gap-1 font-sans text-[10px] font-black whitespace-nowrap text-[#0a0a0c] uppercase sm:text-[12px]"
									>
										<span class="truncate">{overlay.name}</span>
										<span class="shrink-0"
											>rolled {formatTokenAmount(overlay.stakeUnits, decimals)}</span
										>
										<span class="hidden shrink-0 sm:inline">and</span>
									</div>
									<div
										class="mt-1 flex items-baseline gap-1 font-sans text-[10px] font-black whitespace-nowrap uppercase sm:mt-0 sm:text-[12px]"
									>
										<span class={outcomeClass(overlay)}>{outcome(overlay)}</span>
									</div>
								</div>
							</div>
						</div>
					{/key}
				{/if}
			</div>
		</div>
	</div>
{/if}
