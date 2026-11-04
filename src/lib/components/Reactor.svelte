<script lang="ts">
	import { calcNetLamports, formatSignedSol, isFlatline } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game } = useGameContext();

	const REACTIONS = {
		win: ['LFG', 'SEND IT', 'SO BACK', 'GG'],
		lose: ['IT IS OVER', 'COOKED', 'PAPER HANDS', 'COPE'],
		flat: ['SIDEWAYS', 'FLAT.', 'NOTHING']
	} as const;

	function hash(text: string): number {
		let value = 2166136261;
		for (let i = 0; i < text.length; i += 1) {
			value ^= text.charCodeAt(i);
			value = Math.imul(value, 16777619);
		}
		return value >>> 0;
	}

	const bet = $derived(game.active);
	const result = $derived(game.lastResult);
	const tied = $derived(Boolean(bet) && game.isTied);
	const winning = $derived(Boolean(bet) && !tied && game.isWinning);
	const losing = $derived(Boolean(bet) && !tied && !game.isWinning);

	const face = $derived(
		bet ? (tied ? bet.flatFace : winning ? bet.winFace : bet.loseFace) : (result?.face ?? null)
	);

	const flatline = $derived(
		result ? isFlatline(result.status, result.startPrice, result.endPrice) : false
	);

	const tone = $derived<'win' | 'lose' | 'flat'>(
		bet
			? tied
				? 'flat'
				: winning
					? 'win'
					: 'lose'
			: result
				? result.status === 'won'
					? 'win'
					: result.status === 'lost' && !flatline
						? 'lose'
						: 'flat'
				: 'flat'
	);

	const bubble = $derived.by(() => {
		const seed = bet?.id ?? (result ? String(result.at) : '');
		const options = REACTIONS[tone];
		return options[hash(seed) % options.length];
	});

	const delta = $derived(game.deltaPercent);
	const net = $derived(
		result ? calcNetLamports(result.status, result.payoutLamports, result.debitLamports) : 0
	);

	const frame = $derived(
		tone === 'win'
			? 'shadow-[0_0_0_1px_rgba(61,255,192,0.35),0_18px_50px_rgba(0,0,0,0.65),0_0_46px_rgba(61,255,192,0.28)]'
			: tone === 'lose'
				? 'shadow-[0_0_0_1px_rgba(255,46,136,0.32),0_18px_50px_rgba(0,0,0,0.65),0_0_46px_rgba(255,46,136,0.24)]'
				: 'shadow-[0_0_0_1px_rgba(255,216,77,0.32),0_18px_50px_rgba(0,0,0,0.65),0_0_46px_rgba(255,216,77,0.22)]'
	);

	const bubbleTone = $derived(
		tone === 'win'
			? 'border-neon/35 text-neon'
			: tone === 'lose'
				? 'border-hot/35 text-hot'
				: 'border-flat/35 text-flat'
	);

	const tailStroke = $derived(
		tone === 'win'
			? 'stroke-[rgba(61,255,192,0.35)]'
			: tone === 'lose'
				? 'stroke-[rgba(255,46,136,0.35)]'
				: 'stroke-[rgba(255,216,77,0.35)]'
	);

	const halo = $derived(
		tone === 'win'
			? 'bg-[radial-gradient(circle,rgba(61,255,192,0.26),transparent_66%)]'
			: tone === 'lose'
				? 'bg-[radial-gradient(circle,rgba(255,46,136,0.24),transparent_66%)]'
				: 'bg-[radial-gradient(circle,rgba(255,216,77,0.2),transparent_66%)]'
	);

	const chipTone = $derived(
		tone === 'win'
			? 'border-neon/30 bg-neon/[0.07] text-neon'
			: tone === 'lose'
				? 'border-hot/30 bg-hot/[0.07] text-hot'
				: 'border-flat/30 bg-flat/[0.07] text-flat'
	);

	const idleMotion = $derived(
		winning || (result && tone === 'win')
			? 'motion-safe:animate-bob'
			: losing || (result && tone === 'lose')
				? 'motion-safe:animate-shiver'
				: ''
	);
</script>

{#if face}
	<div
		class="reactor pointer-events-none absolute top-[46%] right-[clamp(56px,15vw,220px)] z-[16] flex w-[clamp(108px,16vw,232px)] -translate-y-1/2 flex-col items-center gap-1 motion-safe:animate-reactor-in max-[700px]:top-[47%] max-[700px]:right-[56px] max-[700px]:w-[104px] lg:w-[clamp(200px,15vw,230px)] xl:w-[clamp(220px,15vw,255px)] 2xl:w-[clamp(240px,16vw,290px)] [@media(max-height:720px)]:top-[44%]"
		aria-hidden="true"
	>
		{#key bet?.id ?? result?.at}
			<div
				class="bubble relative rounded-[10px] border bg-[#080514]/[0.88] px-2.5 py-1.5 text-center font-display text-[10px] font-black tracking-[0.16em] whitespace-nowrap backdrop-blur-[6px] motion-safe:animate-bubble-in lg:rounded-xl lg:px-2.5 lg:py-1.5 lg:text-[13px] xl:text-[14.5px] 2xl:px-3 2xl:py-1.5 2xl:text-[16px] {bubbleTone}"
			>
				{bubble}
				<span
					class="absolute top-full left-1/2 size-2 -translate-x-1/2 -translate-y-1 rotate-45 border-r border-b bg-[#080514] lg:hidden {bubbleTone}"
				></span>
				<svg
					class="absolute top-full left-1/2 hidden h-[18px] w-3.5 -translate-x-1/2 overflow-visible lg:block 2xl:h-5 2xl:w-4"
					viewBox="0 0 14 18"
					preserveAspectRatio="none"
					fill="none"
					aria-hidden="true"
				>
					<path
						d="M0 0 L7 18 L14 0"
						class="fill-[#080514] {tailStroke}"
						stroke-width="1"
						stroke-linejoin="round"
						vector-effect="non-scaling-stroke"
					/>
				</svg>
			</div>

			<div class="relative grid size-full place-items-center lg:mt-3 2xl:mt-3.5">
				<div class="absolute inset-[-10%] rounded-full blur-lg {halo}"></div>
				<svg
					class="absolute inset-[-4%] size-[108%] {winning || losing || tied
						? 'motion-safe:animate-orbit'
						: ''}"
					viewBox="0 0 100 100"
					aria-hidden="true"
				>
					<circle
						cx="50"
						cy="50"
						r="48"
						fill="none"
						stroke="rgba(255,255,255,0.22)"
						stroke-width="0.7"
						stroke-dasharray="1 5"
					/>
				</svg>
				{#key face}
					<div class="w-full motion-safe:animate-reaction-pop">
						<div
							class="relative aspect-square w-full -rotate-2 rounded-full bg-[#07040f] p-[4px] lg:p-[5px] {frame} {idleMotion}"
						>
							<img
								class="block size-full rounded-full object-cover"
								src={face}
								alt=""
								draggable="false"
								decoding="async"
							/>
						</div>
					</div>
				{/key}
			</div>

			<div
				class="max-w-full truncate rounded-full border px-2 py-[3px] font-display text-[8.5px] font-bold tracking-[0.14em] whitespace-nowrap tabular-nums lg:px-2.5 lg:py-[3px] lg:text-[10px] 2xl:text-[11px] {chipTone}"
			>
				{#if bet}
					{delta === null
						? '—'
						: delta > 0
							? `↑ ${delta.toFixed(3)}%`
							: delta < 0
								? `↓ ${Math.abs(delta).toFixed(3)}%`
								: '0.000%'}
				{:else if result?.status === 'void'}
					REFUNDED
				{:else}
					{formatSignedSol(net, 2)} SOL
				{/if}
			</div>
		{/key}
	</div>
{/if}
