<script lang="ts">
	import { calcNetUnits, formatSignedTokenAmount, isFlatline } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import SolanaMark from './SolanaMark.svelte';
	import { reactionBubble, type ReactorTone } from './reactor/reactions';
	import { chipToneClass } from './reactor/reactor-styles';
	import ReactorBubble from './reactor/ReactorBubble.svelte';
	import ReactorFace from './reactor/ReactorFace.svelte';

	const { game } = useGameContext();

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

	const tone = $derived<ReactorTone>(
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
		return reactionBubble(seed, tone);
	});

	const delta = $derived(game.deltaPercent);
	const decimals = $derived(game.config?.decimals ?? 9);
	const net = $derived(
		result ? calcNetUnits(result.status, result.payoutUnits, result.debitUnits) : 0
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
		class="reactor pointer-events-none absolute top-[46%] right-[clamp(56px,15vw,220px)] z-16 flex w-[clamp(108px,16vw,232px)] -translate-y-1/2 flex-col items-center gap-1 motion-safe:animate-reactor-in max-[700px]:top-[47%] max-[700px]:right-14 max-[700px]:w-26 lg:w-[clamp(200px,15vw,230px)] xl:w-[clamp(220px,15vw,255px)] 2xl:w-[clamp(240px,16vw,290px)] [@media(max-height:720px)]:top-[44%]"
		aria-hidden="true"
	>
		{#key bet?.id ?? result?.at}
			<ReactorBubble {bubble} {tone} />
			<ReactorFace {face} {tone} motion={idleMotion} orbiting={winning || losing || tied} />

			<div
				class="max-w-full truncate rounded-full border px-2 py-0.75 font-display text-[8.5px] font-bold tracking-[0.14em] whitespace-nowrap tabular-nums lg:px-2.5 lg:py-0.75 lg:text-[10px] 2xl:text-[11px] {chipToneClass(
					tone
				)}"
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
					{formatSignedTokenAmount(net, decimals, 2)} <SolanaMark size={11} />
				{/if}
			</div>
		{/key}
	</div>
{/if}
