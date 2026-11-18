<script lang="ts">
	let {
		spinning,
		catKey,
		dragY,
		travel,
		guideBob
	}: {
		spinning: boolean;
		catKey: string;
		dragY: number;
		travel: number;
		guideBob: boolean;
	} = $props();
</script>

<div class="cat-bob {guideBob ? 'guide-bob' : ''}">
	<div class="heartbeat">
		<div
			class="bezel relative size-[clamp(150px,12vw,182px)] rounded-full p-0.75 max-sm:size-37.5 [@media(max-height:720px)]:size-36 {spinning
				? ''
				: 'motion-safe:animate-orb-breathe'}"
			style:transform={`translateY(${dragY}px) scale(${1 + travel * 0.055})`}
		>
			<div
				class="relative size-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_38%,#201a34,#07050f)] shadow-[inset_0_0_34px_rgba(0,0,0,0.72)]"
			>
				{#key catKey}
					<img
						class="absolute inset-0 size-full object-cover select-none {spinning
							? 'cat-spin'
							: 'cat-idle origin-[50%_82%] brightness-[1.07] motion-safe:animate-cat-breathe'}"
						src={spinning ? '/cat/cat-spin.webp' : '/cat/cat-idle.webp'}
						alt=""
						draggable="false"
						decoding="async"
					/>
				{/key}
				<div
					class="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_120%,rgba(34,232,255,0.14),transparent_58%)]"
				></div>
				<div
					class="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_26px_rgba(0,0,0,0.55),inset_0_2px_10px_rgba(255,255,255,0.08)]"
				></div>
			</div>
		</div>
	</div>
</div>
