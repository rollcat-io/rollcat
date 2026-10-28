<script lang="ts">
	import { formatSol } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { auth, game, market } = useGameContext();

	const config = $derived(game.config);
	const active = $derived(game.active);
	const betting = $derived(game.mode !== null);
	const ringRadius = 83;
	const ringLength = 2 * Math.PI * ringRadius;

	const tied = $derived(game.isTied);
	const winning = $derived(game.isWinning && !tied);
	const losing = $derived(!game.isWinning && !tied);
	const ringOffset = $derived(ringLength * game.roundProgress);
	const secondsLeft = $derived((game.remainingMs / 1000).toFixed(game.remainingMs < 3000 ? 1 : 0));
	const livePaused = $derived(game.mode === 'live' && !config?.playEnabled);
	const waitingForPrice = $derived(market.price === null);
</script>

<div
	class="dock pointer-events-none absolute inset-x-0 bottom-0 z-[25] flex flex-col items-center gap-[9px] bg-[linear-gradient(0deg,rgba(5,3,12,0.96)_0%,rgba(5,3,12,0.72)_55%,transparent_100%)] px-4 pt-5 pb-[calc(18px_+_env(safe-area-inset-bottom,0px))] max-sm:gap-2 max-sm:px-2.5 max-sm:pt-4 max-sm:pb-[calc(12px_+_env(safe-area-inset-bottom,0px))]"
>
	{#if !betting}
		<div class="pointer-events-auto flex w-[min(620px,100%)] gap-3 max-sm:gap-[9px]">
			<button
				type="button"
				class="flex flex-1 cursor-pointer flex-col items-center gap-[5px] rounded-[14px] border border-ice/[0.32] bg-[#080514]/70 px-[18px] py-[15px] shadow-[inset_0_0_30px_rgba(34,232,255,0.05)] transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-ice/65 hover:shadow-[0_0_30px_rgba(34,232,255,0.12)] max-sm:px-2.5 max-sm:py-3"
				onclick={() => game.setMode('demo')}
			>
				<span
					class="font-display text-[19px] font-extrabold tracking-[0.2em] text-[#f2f5ff] max-sm:text-base"
					>DEMO</span
				>
				<span class="text-[8px] tracking-[0.22em] text-muted">10 SOL ON THE HOUSE</span>
			</button>
			<button
				type="button"
				class="flex flex-1 cursor-pointer flex-col items-center gap-[5px] rounded-[14px] border border-neon/[0.32] bg-[#080514]/70 px-[18px] py-[15px] shadow-[inset_0_0_30px_rgba(61,255,192,0.05)] transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-neon/65 hover:shadow-[0_0_30px_rgba(61,255,192,0.12)] max-sm:px-2.5 max-sm:py-3"
				onclick={() => auth.openModal()}
			>
				<span
					class="font-display text-[19px] font-extrabold tracking-[0.2em] text-[#f2f5ff] max-sm:text-base"
					>LOG IN</span
				>
				<span class="text-[8px] tracking-[0.22em] text-muted">PLAY FOR SOL</span>
			</button>
		</div>
	{:else if active}
		<div
			class="stage pointer-events-auto flex min-h-[206px] flex-col items-center justify-end gap-[5px] max-sm:min-h-[192px]"
			aria-label={`${active.direction} round in progress`}
		>
			<div
				class="direction mb-0.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-display text-[9px] font-bold tracking-[0.22em] {active.direction ===
				'up'
					? 'border-neon/40 bg-neon/5 text-neon'
					: 'border-hot/40 bg-hot/5 text-hot'}"
			>
				<span class="text-[13px]">{active.direction === 'up' ? '↑' : '↓'}</span>
				{active.direction.toUpperCase()}
			</div>

			<div
				class="relative grid size-[168px] place-items-center transition-transform duration-[250ms] ease-out max-sm:size-[154px] {winning
					? 'motion-safe:animate-bob'
					: losing
						? 'motion-safe:animate-shiver'
						: ''}"
			>
				<svg
					class="timer-ring absolute inset-0 -rotate-90"
					viewBox="0 0 180 180"
					aria-hidden="true"
				>
					<circle
						class="track fill-none stroke-white/[0.08] [stroke-width:3]"
						cx="90"
						cy="90"
						r={ringRadius}
					/>
					<circle
						class="progress fill-none [stroke-width:3] [stroke-linecap:round] [transition:stroke_0.25s,stroke-dashoffset_0.12s_linear] {tied
							? 'stroke-flat [filter:drop-shadow(0_0_6px_rgba(255,216,77,0.7))]'
							: losing
								? 'stroke-hot [filter:drop-shadow(0_0_6px_rgba(255,46,136,0.65))]'
								: 'stroke-neon [filter:drop-shadow(0_0_6px_rgba(61,255,192,0.65))]'}"
						cx="90"
						cy="90"
						r={ringRadius}
						stroke-dasharray={ringLength}
						stroke-dashoffset={ringOffset}
					/>
				</svg>
				<div
					class="avatar relative size-[138px] overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_40%,#17132a,#080610)] max-sm:size-[126px] {tied
						? 'shadow-[0_0_0_1px_rgba(255,216,77,0.55),0_0_40px_rgba(255,216,77,0.22),0_16px_40px_rgba(0,0,0,0.55)]'
						: 'shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_0_40px_rgba(34,232,255,0.12),0_16px_40px_rgba(0,0,0,0.55)]'}"
				>
					<img
						class="face absolute inset-0 size-full object-cover transition-opacity duration-[220ms] select-none {tied
							? 'show opacity-100'
							: 'opacity-0'}"
						src={active.flatFace}
						alt=""
						draggable="false"
					/>
					<img
						class="face absolute inset-0 size-full object-cover transition-opacity duration-[220ms] select-none {winning
							? 'show opacity-100'
							: 'opacity-0'}"
						src={active.winFace}
						alt=""
						draggable="false"
					/>
					<img
						class="face absolute inset-0 size-full object-cover transition-opacity duration-[220ms] select-none {losing
							? 'show opacity-100'
							: 'opacity-0'}"
						src={active.loseFace}
						alt=""
						draggable="false"
					/>
				</div>
			</div>
			<div
				class="timer font-display text-[11px] tracking-[0.16em] tabular-nums {tied
					? 'text-flat/90'
					: active.direction === 'up'
						? 'text-neon/80'
						: 'text-hot/80'}"
			>
				{tied ? 'FLATLINED' : `${secondsLeft}s`}
			</div>
		</div>
	{:else}
		<div class="pointer-events-auto flex w-[min(680px,100%)] gap-[clamp(10px,2.5vw,26px)]">
			<button
				type="button"
				class="bet up relative flex h-[92px] flex-1 cursor-pointer items-center justify-center gap-3 rounded-[18px] border border-neon/[0.55] bg-panel/[0.82] bg-[linear-gradient(135deg,rgba(var(--accent-rgb),0.2),rgba(var(--accent-rgb),0.03)_62%)] text-[#f4fff9] shadow-[inset_0_0_40px_rgba(var(--accent-rgb),0.08),0_0_0_1px_rgba(255,255,255,0.02),0_10px_40px_rgba(0,0,0,0.45)] transition-[transform,box-shadow,border-color,opacity] [--accent-rgb:61_255_192] [--accent:var(--color-neon)] [clip-path:polygon(22px_0,100%_0,100%_calc(100%_-_22px),calc(100%_-_22px)_100%,0_100%,0_22px)] after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(180deg,rgba(255,255,255,0.06),transparent_40%)] after:content-[''] enabled:hover:-translate-y-[3px] enabled:hover:border-[var(--accent)] enabled:hover:shadow-[inset_0_0_50px_rgba(var(--accent-rgb),0.14),0_0_40px_rgba(var(--accent-rgb),0.22),0_14px_50px_rgba(0,0,0,0.5)] enabled:active:translate-y-0 enabled:active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40 max-sm:h-[78px] max-sm:gap-2 max-sm:rounded-[15px]"
				onclick={() => game.place('up')}
				disabled={game.placing || livePaused || waitingForPrice}
			>
				<span
					class="bet-arrow font-display text-[31px] leading-none text-[var(--accent)] [text-shadow:0_0_18px_rgba(var(--accent-rgb),0.55)] max-sm:text-[26px]"
					>↑</span
				>
				<span
					class="bet-label font-display text-[clamp(22px,3.2vw,29px)] font-extrabold tracking-[0.16em] text-[#f7fff9] max-sm:text-xl"
					>{game.placing ? 'LOCKING' : 'UP'}</span
				>
				<span
					class="bet-stake absolute right-[18px] bottom-[9px] text-[8px] tracking-[0.18em] text-white/45"
					>{formatSol(config?.stakeLamports ?? 0, 2)} SOL</span
				>
			</button>
			<button
				type="button"
				class="bet down relative flex h-[92px] flex-1 cursor-pointer items-center justify-center gap-3 rounded-[18px] border border-hot/[0.55] bg-panel/[0.82] bg-[linear-gradient(135deg,rgba(var(--accent-rgb),0.2),rgba(var(--accent-rgb),0.03)_62%)] text-[#f4fff9] shadow-[inset_0_0_40px_rgba(var(--accent-rgb),0.08),0_0_0_1px_rgba(255,255,255,0.02),0_10px_40px_rgba(0,0,0,0.45)] transition-[transform,box-shadow,border-color,opacity] [--accent-rgb:255_46_136] [--accent:var(--color-hot)] [clip-path:polygon(22px_0,100%_0,100%_calc(100%_-_22px),calc(100%_-_22px)_100%,0_100%,0_22px)] after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(180deg,rgba(255,255,255,0.06),transparent_40%)] after:content-[''] enabled:hover:-translate-y-[3px] enabled:hover:border-[var(--accent)] enabled:hover:shadow-[inset_0_0_50px_rgba(var(--accent-rgb),0.14),0_0_40px_rgba(var(--accent-rgb),0.22),0_14px_50px_rgba(0,0,0,0.5)] enabled:active:translate-y-0 enabled:active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40 max-sm:h-[78px] max-sm:gap-2 max-sm:rounded-[15px]"
				onclick={() => game.place('down')}
				disabled={game.placing || livePaused || waitingForPrice}
			>
				<span
					class="bet-arrow font-display text-[31px] leading-none text-[var(--accent)] [text-shadow:0_0_18px_rgba(var(--accent-rgb),0.55)] max-sm:text-[26px]"
					>↓</span
				>
				<span
					class="bet-label font-display text-[clamp(22px,3.2vw,29px)] font-extrabold tracking-[0.16em] text-[#f7fff9] max-sm:text-xl"
					>{game.placing ? 'LOCKING' : 'DOWN'}</span
				>
				<span
					class="bet-stake absolute right-[18px] bottom-[9px] text-[8px] tracking-[0.18em] text-white/45"
					>{formatSol(config?.stakeLamports ?? 0, 2)} SOL</span
				>
			</button>
		</div>
		<div
			class="pointer-events-auto flex min-h-3 items-center gap-[7px] text-center text-[8px] tracking-[0.22em] text-[#dce1ff]/[0.35]"
		>
			{#if livePaused}
				<span class="text-warn">{game.liveDisabledMessage}</span>
			{:else if waitingForPrice}
				<span>SYNCING PRICE FEED</span>
			{:else}
				<span>{game.mode === 'demo' ? 'DEMO' : 'LIVE'}</span>
				<span class="opacity-40">·</span>
				<span
					>{config ? (config.feeBps / 100).toFixed(config.feeBps % 100 === 0 ? 0 : 1) : '1'}% FEE</span
				>
			{/if}
		</div>
	{/if}
</div>
