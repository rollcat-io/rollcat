<script lang="ts">
	import { asset } from '$app/paths';
	import { onMount } from 'svelte';

	type Mark = { name: string; label: string; note: string };
	type Group = { label: string; swatch: string; blurb: string; marks: Mark[] };

	const sizes = [64, 32, 16];

	const groups: Group[] = [
		{
			label: 'Bright green',
			swatch: '#00b04a',
			blurb: 'Strongest pop against both the dark app and light browser chrome.',
			marks: [
				{ name: 'green-body', label: 'Full body', note: 'Baseline — same framing as today.' },
				{ name: 'green-face', label: 'Face crop', note: 'Body cropped out, head fills the frame.' },
				{ name: 'green-stars', label: 'Rolling stars', note: 'Confused stars circling the head.' },
				{ name: 'green-dizzy', label: 'Dizzy orbit', note: 'Star ring looping around the head.' },
				{ name: 'green-cap', label: 'Helicopter cap', note: 'Propeller beanie instead of stars.' }
			]
		},
		{
			label: 'Bright orange',
			swatch: '#ff6a00',
			blurb: 'Doge-adjacent warmth; the tabby fur blends less than on green.',
			marks: [
				{ name: 'orange-body', label: 'Full body', note: 'Baseline — same framing as today.' },
				{
					name: 'orange-face',
					label: 'Face crop',
					note: 'Body cropped out, head fills the frame.'
				},
				{ name: 'orange-stars', label: 'Rolling stars', note: 'Confused stars circling the head.' },
				{ name: 'orange-dizzy', label: 'Dizzy orbit', note: 'Star ring looping around the head.' },
				{
					name: 'orange-cap',
					label: 'Helicopter cap',
					note: 'Blue cap so it separates from the orange.'
				}
			]
		},
		{
			label: 'Lime',
			swatch: '#a8d600',
			blurb: 'Acid-green energy without going full neon.',
			marks: [
				{ name: 'lime-face', label: 'Face crop', note: 'Body cropped out, head fills the frame.' },
				{ name: 'lime-stars', label: 'Rolling stars', note: 'Confused stars circling the head.' }
			]
		},
		{
			label: 'Sky',
			swatch: '#0b86ea',
			blurb: 'Cool counterpoint; reads clearly at 16px.',
			marks: [
				{ name: 'sky-face', label: 'Face crop', note: 'Body cropped out, head fills the frame.' },
				{ name: 'sky-cap', label: 'Helicopter cap', note: 'Red cap on blue.' }
			]
		}
	];

	let light = $state(false);
	let active = $state<string | null>(null);
	let originals: { el: HTMLLinkElement; href: string | null }[] = [];

	onMount(() => {
		originals = [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')].map((el) => ({
			el,
			href: el.getAttribute('href')
		}));

		// The game shell locks the body to the viewport; the lab is a long page.
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'auto';

		return () => {
			document.body.style.overflow = previousOverflow;
			for (const { el, href } of originals) {
				if (href) el.setAttribute('href', href);
			}
		};
	});

	function useInTab(name: string) {
		active = name;
		for (const { el } of originals) {
			el.setAttribute('href', `/logo-lab/${name}.png`);
			el.removeAttribute('sizes');
		}
	}

	function resetTab() {
		active = null;
		for (const { el, href } of originals) {
			if (href) el.setAttribute('href', href);
		}
	}
</script>

<svelte:head>
	<title>ROLLCAT — token mark lab</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div
	class="min-h-dvh px-5 pt-10 pb-20 font-sans transition-colors sm:px-8 {light
		? 'bg-[#f1f1f3] text-[#141418]'
		: 'bg-[#0a0a0c] text-[#ececf1]'}"
>
	<header class="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6">
		<div>
			<p class="text-[11px] font-semibold tracking-[0.28em] uppercase opacity-45">
				Temp route · raster only
			</p>
			<h1 class="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Token mark lab</h1>
			<p class="mt-3 max-w-xl text-sm leading-6 opacity-65">
				Five directions for the ROLLCAT icon. Compare at 512, 64, 32 and 16px — the tab strip below
				each mark is the real test. Nothing here is wired into the app; once a direction wins we
				vectorise it and regenerate the favicon.
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-3">
			<div
				class="flex items-center gap-3 rounded-full border px-3 py-2 text-xs {light
					? 'border-black/10 bg-white'
					: 'border-white/10 bg-white/5'}"
			>
				<span class="opacity-55">Current</span>
				<img
					src="/icons/icon-32.png"
					alt="Current app icon"
					width="32"
					height="32"
					class="rounded-[4px]"
				/>
				<img src="/favicon.svg" alt="Current favicon" width="16" height="16" />
			</div>
			<button
				type="button"
				onclick={() => (light = !light)}
				class="rounded-full border px-4 py-2 text-xs font-medium transition-colors {light
					? 'border-black/10 bg-white hover:bg-black/5'
					: 'border-white/10 bg-white/5 hover:bg-white/10'}"
			>
				{light ? 'Preview on dark' : 'Preview on light'}
			</button>
		</div>
	</header>

	<main class="mx-auto mt-12 max-w-6xl space-y-14">
		{#each groups as group (group.label)}
			<section>
				<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
					<span
						class="inline-block size-3 rounded-full ring-2 ring-black/10"
						style:background={group.swatch}
					></span>
					<h2 class="text-base font-semibold tracking-tight">{group.label}</h2>
					<p class="text-xs opacity-50">{group.blurb}</p>
				</div>

				<div class="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
					{#each group.marks as mark (mark.name)}
						<article
							class="flex flex-col rounded-2xl border p-3 {light
								? 'border-black/10 bg-white'
								: 'border-white/10 bg-white/[0.035]'}"
						>
							<img
								src="/logo-lab/{mark.name}.png"
								alt={mark.label}
								width="512"
								height="512"
								class="aspect-square w-full rounded-xl"
							/>

							<div class="mt-3 flex items-start justify-between gap-2">
								<div>
									<h3 class="text-sm font-semibold">{mark.label}</h3>
									<p class="mt-0.5 text-[11px] leading-4 opacity-50">{mark.note}</p>
								</div>
								<a
									href={asset(`logo-lab/${mark.name}.png` as Parameters<typeof asset>[0])}
									download
									class="shrink-0 rounded-md border px-2 py-1 text-[10px] font-medium opacity-60 hover:opacity-100 {light
										? 'border-black/10'
										: 'border-white/10'}"
								>
									512 PNG
								</a>
							</div>

							<div class="mt-4 flex items-end gap-3">
								{#each sizes as size (size)}
									<figure class="text-center">
										<img
											src="/logo-lab/{mark.name}-{size}.png"
											alt="{mark.label} at {size} pixels"
											width={size}
											height={size}
											class="mx-auto rounded-[3px]"
										/>
										<figcaption class="mt-1 text-[10px] tabular-nums opacity-40">
											{size}
										</figcaption>
									</figure>
								{/each}
							</div>

							<div
								class="mt-4 flex items-center gap-2 rounded-t-lg border border-b-0 px-2.5 pt-2 pb-2 {light
									? 'border-black/10 bg-[#dfe1e5]'
									: 'border-white/10 bg-[#202124]'}"
							>
								<img src="/logo-lab/{mark.name}-16.png" alt="" width="16" height="16" />
								<span class="truncate text-[11px] opacity-70"
									>ROLLCAT — 5 second SOL prediction</span
								>
								<span class="ml-auto text-[11px] opacity-35">×</span>
							</div>

							<button
								type="button"
								onclick={() => useInTab(mark.name)}
								class="rounded-b-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors {active ===
								mark.name
									? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
									: light
										? 'border-black/10 bg-white hover:bg-black/5'
										: 'border-white/10 bg-white/5 hover:bg-white/10'}"
							>
								{active === mark.name ? 'Live in this tab ✓' : 'Use as tab icon'}
							</button>
						</article>
					{/each}
				</div>
			</section>
		{/each}

		<section
			class="rounded-2xl border p-5 text-xs leading-6 {light
				? 'border-black/10 bg-white'
				: 'border-white/10 bg-white/[0.035]'}"
		>
			<p class="font-semibold">How these were made</p>
			<p class="mt-1 opacity-60">
				Rasters live in <code class="opacity-80">client/static/logo-lab</code> and are generated by
				<code class="opacity-80">node scripts/logo-lab.mjs</code> from
				<code class="opacity-80">spinning-cat-clean.png</code>. Backgrounds, stars and the cap are
				flat shapes, so the winning mark can be traced cleanly later. No text inside the mark, no
				neon, no HUD.
			</p>
			{#if active}
				<button
					type="button"
					onclick={resetTab}
					class="mt-3 rounded-md border px-2.5 py-1 font-medium {light
						? 'border-black/15 hover:bg-black/5'
						: 'border-white/15 hover:bg-white/10'}"
				>
					Restore the real favicon
				</button>
			{/if}
		</section>
	</main>
</div>
