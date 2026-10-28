<script lang="ts">
	import { formatSol } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game } = useGameContext();
	const result = $derived(game.lastResult);

	const net = $derived(
		result
			? result.status === 'won'
				? result.stakeLamports
				: result.status === 'lost'
					? -result.stakeLamports
					: 0
			: 0
	);
	const flatline = $derived(
		Boolean(
			result &&
			result.status === 'lost' &&
			result.endPrice !== null &&
			result.endPrice === result.startPrice
		)
	);
	const title = $derived(
		result
			? result.status === 'void'
				? 'VOID'
				: result.status === 'won'
					? result.direction === 'up'
						? 'PUMPED'
						: 'DUMPED'
					: flatline
						? 'FLATLINED'
						: 'REKT'
			: ''
	);
	const tone = $derived(
		result?.status === 'won'
			? 'win'
			: result?.status === 'lost'
				? flatline
					? 'flatline'
					: 'lose'
				: 'flat'
	);
	const flashTone = $derived(
		tone === 'win'
			? 'bg-[radial-gradient(ellipse_at_50%_55%,rgba(61,255,192,0.16),transparent_60%)]'
			: tone === 'lose'
				? 'bg-[radial-gradient(ellipse_at_50%_55%,rgba(255,46,136,0.14),transparent_60%)]'
				: tone === 'flatline'
					? 'bg-[radial-gradient(ellipse_at_50%_55%,rgba(255,216,77,0.13),transparent_60%)]'
					: ''
	);
	const titleTone = $derived(
		tone === 'win'
			? 'text-[#c8ffef] [text-shadow:0_0_20px_rgba(61,255,192,0.8),0_0_80px_rgba(61,255,192,0.45)]'
			: tone === 'lose'
				? 'text-[#ffd1e5] [text-shadow:0_0_20px_rgba(255,46,136,0.8),0_0_80px_rgba(255,46,136,0.4)]'
				: tone === 'flatline'
					? 'text-[#fff3c4] [text-shadow:0_0_20px_rgba(255,216,77,0.8),0_0_80px_rgba(255,216,77,0.4)]'
					: 'text-[#d8d9ef] [text-shadow:0_0_40px_rgba(164,92,255,0.4)]'
	);
	const amountTone = $derived(
		tone === 'win'
			? 'text-neon'
			: tone === 'lose'
				? 'text-hot'
				: tone === 'flatline'
					? 'text-flat'
					: 'text-[#ebf0ff]/[0.78]'
	);
</script>

{#if result}
	{#key result.at}
		<div
			class="screen-flash pointer-events-none fixed inset-0 z-[23] animate-screen-flash motion-reduce:hidden {flashTone}"
		></div>
		<div
			class="pointer-events-none absolute top-[33%] left-1/2 z-[24] -translate-x-1/2 -translate-y-1/2 text-center max-sm:top-[30%]"
			aria-live="polite"
		>
			<div
				class="animate-result-in [text-shadow:0_0_40px_rgba(0,0,0,0.9)] motion-reduce:animate-none"
			>
				<div
					class="font-display text-[clamp(38px,8vw,74px)] leading-none font-black tracking-[0.08em] {titleTone}"
				>
					{title}
				</div>
				<div
					class="mt-1.5 font-display text-[clamp(14px,2vw,19px)] font-bold tracking-[0.14em] tabular-nums {amountTone}"
				>
					{#if result.status === 'void'}
						REFUNDED {formatSol(result.debitLamports)} SOL
					{:else}
						{net > 0 ? '+' : net < 0 ? '−' : ''}{formatSol(Math.abs(net))} SOL
					{/if}
				</div>
			</div>
		</div>
	{/key}
{/if}
