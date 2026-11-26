<script lang="ts">
	import { formatTokenAmount, isFlatline } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Avatar from './Avatar.svelte';

	const { game } = useGameContext();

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
		aria-label="Breaking news: recent rolls"
	>
		<div class="flex h-10 items-stretch">
			<div
				class="relative flex shrink-0 items-center overflow-hidden bg-[linear-gradient(90deg,#9d0000_0%,#e00000_55%,#ff1a1a_100%)] pr-3 pl-4 text-white"
			>
				<span
					class="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.9)_0_2px,transparent_2px_5px)]"
					aria-hidden="true"
				></span>
				<span class="flex flex-col justify-center font-sans leading-none uppercase italic">
					<span class="text-[8px] font-bold tracking-[0.24em] text-white/85">BREAKING</span>
					<span
						class="mt-0.5 text-[15px] font-black tracking-[0.02em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
						>NEWS</span
					>
				</span>
				<span
					class="mt-1 ml-2 self-start rounded-[2px] bg-[#ffd400] px-1 py-0.5 font-sans text-[6px] font-black tracking-[0.12em] text-black"
					>LIVE</span
				>
			</div>

			<div
				class="relative min-w-0 flex-1 overflow-hidden bg-white [mask-image:linear-gradient(90deg,#000_94%,transparent)]"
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
										<Avatar seed={roll.name} size={24} class="ring-1 ring-black/15" />
										<span class="font-black">{roll.name}</span>
										<span>rolled {formatTokenAmount(roll.stakeUnits, decimals)} and</span>
										{#if roll.status === 'won'}
											<span class="text-[#0a7d3e]">doubled</span>
										{:else if isFlatline(roll.status, roll.startPrice, roll.endPrice)}
											<span class="text-[#a86b00]">flatlined</span>
										{:else}
											<span class="text-[#c40000]">got rugged</span>
										{/if}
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
		</div>
	</div>
{/if}
