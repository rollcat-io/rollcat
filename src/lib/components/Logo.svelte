<script lang="ts">
	let { compact = false }: { compact?: boolean } = $props();
</script>

<span class="brand" class:compact>
	<svg class="mark" viewBox="0 0 512 512" aria-hidden="true">
		<defs>
			<linearGradient id="logo-neon" x1="0" y1="1" x2="1" y2="0">
				<stop offset="0" stop-color="#ff2e88" />
				<stop offset=".48" stop-color="#a45cff" />
				<stop offset="1" stop-color="#22e8ff" />
			</linearGradient>
		</defs>
		<circle
			cx="256"
			cy="256"
			r="226"
			fill="none"
			stroke="#22e8ff"
			stroke-opacity=".45"
			stroke-width="5"
			stroke-dasharray="7 20"
		/>
		<circle
			cx="256"
			cy="256"
			r="196"
			fill="none"
			stroke="url(#logo-neon)"
			stroke-opacity=".7"
			stroke-width="9"
		/>
		<path d="M256 92 L396 271 H313 V420 H199 V271 H116 Z" fill="url(#logo-neon)" />
		<path
			d="M256 92 L396 271 H313 V420 H199 V271 H116 Z"
			fill="none"
			stroke="#fff"
			stroke-opacity=".2"
			stroke-width="5"
		/>
	</svg>
	{#if !compact}
		<span class="wordmark"><span>UP</span>UP<b>GO</b></span>
	{/if}
</span>

<style>
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		user-select: none;
	}
	.mark {
		width: 34px;
		height: 34px;
		filter: drop-shadow(0 0 12px rgba(34, 232, 255, 0.38));
	}
	.wordmark {
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 19px;
		letter-spacing: 0.16em;
		line-height: 1;
		color: #f2f4ff;
		text-shadow: 0 0 18px rgba(34, 232, 255, 0.2);
	}
	.wordmark span {
		color: var(--neon);
	}
	.wordmark b {
		color: var(--hot);
		font-weight: 800;
	}
	.compact .mark {
		width: 30px;
		height: 30px;
	}
	@media (max-width: 520px) {
		.wordmark {
			font-size: 16px;
			letter-spacing: 0.12em;
		}
		.mark {
			width: 28px;
			height: 28px;
		}
	}
	@media (max-width: 380px) {
		.wordmark {
			display: none;
		}
	}
</style>
