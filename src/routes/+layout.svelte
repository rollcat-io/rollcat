<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const ogImage = $derived(new URL('/og.png', page.url.origin).href);

	onMount(() => {
		if (import.meta.env.PROD && 'serviceWorker' in navigator) {
			navigator.serviceWorker.register('/sw.js').catch(() => undefined);
		}
	});
</script>

<svelte:head>
	<title>ROLL INU — 5 second SOL prediction</title>
	<meta
		name="description"
		content="Roll with the cat. Call SOL up or down in the next 5 seconds. Double your SOL if you are right. Demo mode included. No smart contract."
	/>
	<link rel="canonical" href={page.url.origin} />
	<link rel="manifest" href="/manifest.webmanifest" />
	<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
	<link rel="icon" href="/icons/icon-32.png" sizes="32x32" type="image/png" />
	<link rel="apple-touch-icon" href="/icons/icon-180.png" />
	<meta name="theme-color" content="#05030c" />
	<meta name="color-scheme" content="dark" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
	<meta name="apple-mobile-web-app-title" content="ROLL INU" />
	<meta name="mobile-web-app-capable" content="yes" />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="ROLL INU" />
	<meta property="og:title" content="ROLL INU — call the next 5 seconds" />
	<meta
		property="og:description"
		content="Roll with the cat. SOL goes up or down? Five seconds. 2x if you call it. 1% fee."
	/>
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:url" content={page.url.origin} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="ROLL INU — call the next 5 seconds" />
	<meta
		name="twitter:description"
		content="Roll with the cat. SOL goes up or down? Five seconds. 2x if you call it. 1% fee."
	/>
	<meta name="twitter:image" content={ogImage} />
</svelte:head>

{@render children()}
