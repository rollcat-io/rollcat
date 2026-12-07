<script lang="ts">
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import type { PageData } from './$types';
	import Seo from '#lib/components/Seo.svelte';
	import { avatarDataUri } from '#lib/game/avatar';
	import { formatLamports } from '#lib/og/links';

	let { data }: { data: PageData } = $props();

	const avatar = $derived(
		data.preview?.avatar
			? `/avatars/${data.preview.avatar}`
			: avatarDataUri(data.preview?.name ?? data.code ?? 'rollcat', 192)
	);
	const name = $derived(data.preview?.name ?? data.code);
	const playHref = $derived(data.playHref as ResolvedPathname);
	const amount = $derived(data.giftInfo ? formatLamports(data.giftInfo.amount) : null);
	const giftOpen = $derived(Boolean(data.giftInfo && !data.giftInfo.claimed));
	const headline = $derived(
		!data.preview
			? 'INVITE NOT FOUND'
			: giftOpen
				? 'SENT YOU A GIFT'
				: data.giftInfo?.claimed
					? 'GIFT ALREADY CLAIMED'
					: 'INVITED YOU'
	);
</script>

<Seo {...data.seo} />

<svelte:head>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<main
	class="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-ink px-5 py-10 text-[#f2f4ff]"
>
	<div class="pointer-events-none absolute inset-0">
		<div
			class="absolute -top-32 left-1/2 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-neon/10 blur-[120px]"
		></div>
		<div
			class="absolute -bottom-40 -left-24 h-[26rem] w-[26rem] rounded-full bg-hot/10 blur-[110px]"
		></div>
		<div
			class="absolute top-1/3 -right-24 h-[24rem] w-[24rem] rounded-full bg-violet/12 blur-[110px]"
		></div>
	</div>

	<div class="relative z-10 flex w-full max-w-md flex-col items-center text-center">
		<a
			href={resolve('/')}
			class="mb-8 flex items-center gap-3 no-underline"
			aria-label="Rollcat home"
		>
			<img src="/logo.svg" alt="" class="h-11 w-11 rounded-xl" />
			<span class="font-display text-[22px] font-extrabold tracking-[0.18em] text-[#f2f4ff]">
				ROLL<span class="text-neon">CAT</span>
			</span>
		</a>

		<div
			class="w-full rounded-2xl border border-white/10 bg-white/[0.035] px-6 py-8 shadow-[0_24px_90px_rgba(0,0,0,0.55)] backdrop-blur-sm"
		>
			<div class="mx-auto mb-5 w-fit rounded-full border border-neon/30 bg-neon/8 p-1.5">
				<img
					src={avatar}
					alt=""
					class="h-24 w-24 rounded-full border border-white/15 object-cover"
				/>
			</div>

			<div class="text-[10px] font-semibold tracking-[0.28em] text-muted">
				{headline}
			</div>
			<h1
				class="mt-2 font-display text-[clamp(1.7rem,8vw,2.6rem)] font-extrabold tracking-[0.02em] break-words text-[#f2f4ff]"
			>
				{name}
			</h1>

			{#if giftOpen && amount}
				<div
					class="mx-auto mt-5 flex w-fit items-center gap-2 rounded-full border border-neon/35 bg-neon/10 px-4 py-2 text-[13px] font-semibold tracking-[0.08em] text-neon"
				>
					<span class="h-2 w-2 rounded-full bg-neon shadow-[0_0_12px_#3dffc0]"></span>
					{amount} SOL WAITING
				</div>
				<p class="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed text-muted-strong">
					Hit play and the gift lands in your balance. Call SOL up or down. Five seconds.
				</p>
			{:else if data.giftInfo?.claimed}
				<p class="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed text-muted-strong">
					This gift has already been claimed, but the invite still works. Come roll with the cat.
				</p>
			{:else if data.notice}
				<p class="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed text-warn/90">
					{data.notice}
				</p>
			{:else if data.preview}
				<p class="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed text-muted-strong">
					{name} wants you in the pit. Call SOL up or down in five seconds. Double your SOL if you are
					right.
				</p>
			{:else}
				<p class="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed text-muted-strong">
					This invite no longer exists. You can still jump into a round and call the next five
					seconds.
				</p>
			{/if}

			<a
				href={playHref}
				class="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-neon to-ice px-5 py-4 font-display text-[16px] font-extrabold tracking-[0.16em] text-ink no-underline shadow-[0_0_38px_rgba(61,255,192,0.35)] transition-transform hover:scale-[1.015]"
			>
				PLAY NOW
				<span aria-hidden="true">→</span>
			</a>

			<div
				class="mt-5 flex items-center justify-center gap-3 text-[9px] tracking-[0.22em] text-muted"
			>
				<span>5 SECOND ROUNDS</span>
				<span class="text-neon">·</span>
				<span>2X IF RIGHT</span>
				<span class="text-neon">·</span>
				<span>SOLANA</span>
			</div>
		</div>
	</div>
</main>
