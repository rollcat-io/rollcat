<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';

	let {
		title,
		onclose,
		children,
		wide = false
	}: {
		title: string;
		onclose: () => void;
		children: Snippet;
		wide?: boolean;
	} = $props();

	let panel = $state<HTMLDivElement | null>(null);

	onMount(() => {
		panel?.focus();
	});

	function onkeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onclose();
	}
</script>

<svelte:window {onkeydown} />

<div class="overlay">
	<button type="button" class="backdrop" aria-label="Close dialog" onclick={onclose}></button>
	<div
		class="panel"
		class:wide
		role="dialog"
		aria-modal="true"
		aria-label={title}
		tabindex="-1"
		bind:this={panel}
	>
		<div class="head">
			<h2>{title}</h2>
			<button type="button" class="x" aria-label="Close" onclick={onclose}>×</button>
		</div>
		{@render children()}
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: grid;
		place-items: center;
		padding: 16px;
	}
	.backdrop {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
		background: rgba(2, 1, 6, 0.78);
		backdrop-filter: blur(8px);
		cursor: default;
	}
	.panel {
		position: relative;
		width: min(420px, 100%);
		max-height: min(86dvh, 760px);
		overflow-y: auto;
		padding: 20px;
		border-radius: 18px;
		border: 1px solid rgba(164, 92, 255, 0.28);
		background: linear-gradient(150deg, rgba(164, 92, 255, 0.08), transparent 45%), #080512;
		box-shadow:
			0 30px 100px rgba(0, 0, 0, 0.8),
			0 0 60px rgba(164, 92, 255, 0.12),
			inset 0 0 50px rgba(34, 232, 255, 0.03);
		outline: none;
		animation: panel-in 0.2s ease-out;
	}
	.panel.wide {
		width: min(520px, 100%);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 16px;
	}
	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 700;
		letter-spacing: 0.24em;
		color: #f0f3ff;
	}
	.x {
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background: transparent;
		color: var(--muted);
		font-size: 18px;
		line-height: 1;
		cursor: pointer;
	}
	.x:hover {
		color: #fff;
		border-color: rgba(255, 255, 255, 0.25);
	}
	@keyframes panel-in {
		from {
			opacity: 0;
			transform: translateY(10px) scale(0.985);
		}
	}
	@media (max-width: 640px) {
		.panel {
			padding: 16px;
		}
	}
</style>
