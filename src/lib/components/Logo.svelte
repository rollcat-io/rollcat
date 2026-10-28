<script lang="ts">
	let { compact = false }: { compact?: boolean } = $props();
</script>

<span class="inline-flex items-center gap-2.5 select-none {compact ? 'compact' : ''}">
	<svg
		class="mark shrink-0 drop-shadow-[0_0_12px_rgba(34,232,255,0.38)] {compact
			? 'size-[30px]'
			: 'size-[34px] max-[520px]:size-7'}"
		viewBox="0 0 512 512"
		aria-hidden="true"
	>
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
		<span
			class="font-display text-[19px] leading-none font-extrabold tracking-[0.16em] text-[#f2f4ff] [text-shadow:0_0_18px_rgba(34,232,255,0.2)] max-[520px]:text-base max-[520px]:tracking-[0.12em] max-[380px]:hidden"
			><span class="text-neon">UP</span>UP<b class="font-extrabold text-hot">GO</b></span
		>
	{/if}
</span>
