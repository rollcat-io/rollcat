<script lang="ts">
	import { useGameContext } from '#lib/game/context';

	const { auth, game } = useGameContext();
	const message = $derived(game.error);
	const showDeposit = $derived(Boolean(auth.session) && /balance|deposit/i.test(message ?? ''));
</script>

{#if message}
	<div
		class="absolute top-[calc(146px_+_env(safe-area-inset-top,0px))] left-1/2 z-40 flex max-w-[min(92vw,480px)] -translate-x-1/2 animate-toast-in items-center gap-2.5 rounded-[10px] border border-warn/35 bg-[#0e0816]/[0.94] py-[9px] pr-2.5 pl-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.55),0_0_30px_rgba(255,179,71,0.07)] max-[760px]:top-[calc(190px_+_env(safe-area-inset-top,0px))]"
		role="alert"
	>
		<span class="text-[10px] leading-[1.4] tracking-[0.08em] text-[#f2e9dc]">{message}</span>
		{#if showDeposit}
			<button
				type="button"
				class="flex-none cursor-pointer rounded-md border border-neon/40 bg-neon/10 px-[9px] py-1.5 text-[8px] tracking-[0.14em] text-neon"
				onclick={() => {
					game.error = null;
					game.openDeposit();
				}}
			>
				DEPOSIT
			</button>
		{/if}
		<button
			type="button"
			class="size-6 flex-none cursor-pointer rounded-full border-0 bg-transparent text-base leading-none text-muted hover:text-white"
			aria-label="Dismiss"
			onclick={() => (game.error = null)}>×</button
		>
	</div>
{/if}
