<script lang="ts">
	const cracks = [
		{
			d: 'M620 350 L586 320 L600 292 L566 266 L578 238 L548 212 L556 184 L532 158 L540 126',
			delay: 0
		},
		{
			d: 'M620 350 L652 314 L640 288 L676 260 L664 232 L700 208 L688 178 L718 150 L710 120',
			delay: 30
		},
		{
			d: 'M620 350 L582 356 L560 334 L526 342 L500 320 L466 328 L442 304 L412 310',
			delay: 60
		},
		{
			d: 'M620 350 L658 344 L680 366 L716 354 L742 376 L780 366 L808 388 L840 378',
			delay: 90
		},
		{
			d: 'M620 350 L602 384 L614 412 L584 438 L598 468 L570 496 L582 528 L552 556 L560 588 L536 620 L548 654',
			delay: 45
		},
		{
			d: 'M620 350 L646 382 L632 408 L662 434 L648 464 L680 490 L666 522 L698 548 L688 582 L714 612 L702 646',
			delay: 75
		}
	];

	const branches = [
		{ d: 'M586 320 L556 314 L538 292', delay: 150 },
		{ d: 'M652 314 L680 306 L696 284', delay: 170 },
		{ d: 'M600 292 L572 286', delay: 210 },
		{ d: 'M640 288 L668 284 L682 266', delay: 190 },
		{ d: 'M584 438 L556 432 L544 410', delay: 220 },
		{ d: 'M662 434 L690 428 L704 406', delay: 240 },
		{ d: 'M570 496 L544 490 L534 468', delay: 260 },
		{ d: 'M680 490 L708 484 L720 462', delay: 280 },
		{ d: 'M526 342 L510 318 L486 312', delay: 300 },
		{ d: 'M716 354 L734 330 L760 326', delay: 320 },
		{ d: 'M614 412 L640 408 L654 390', delay: 340 },
		{ d: 'M632 408 L606 404 L592 386', delay: 360 }
	];
</script>

<div
	class="screen-crack pointer-events-none absolute inset-0 z-[90] overflow-hidden"
	aria-hidden="true"
>
	<div class="crack-flash absolute inset-0"></div>
	<div class="crack-screen-flash absolute inset-0"></div>

	<svg
		class="absolute inset-0 size-full"
		viewBox="0 0 1000 700"
		preserveAspectRatio="none"
		fill="none"
	>
		{#each cracks as crack (crack.d)}
			<path
				d={crack.d}
				class="crack-line"
				pathLength="1"
				style={`animation-delay:${crack.delay}ms`}
			/>
		{/each}
		{#each branches as branch (branch.d)}
			<path
				d={branch.d}
				class="crack-line crack-branch"
				pathLength="1"
				style={`animation-delay:${branch.delay}ms`}
			/>
		{/each}
	</svg>
</div>

<style>
	.crack-line {
		stroke: rgba(232, 255, 255, 0.92);
		stroke-width: 1.7;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: crack-draw 430ms cubic-bezier(0.12, 0.8, 0.24, 1) both;
		filter: drop-shadow(0 0 2px rgba(160, 255, 255, 0.75))
			drop-shadow(1px 1px 0 rgba(0, 0, 0, 0.85));
	}

	.crack-branch {
		stroke-width: 1.05;
		stroke: rgba(214, 255, 255, 0.78);
		animation-duration: 300ms;
	}

	.crack-flash {
		background: radial-gradient(
			circle at 62% 50%,
			rgba(245, 255, 255, 0.95) 0,
			rgba(160, 255, 255, 0.45) 2.5%,
			transparent 11%
		);
		animation: crack-flash 700ms ease-out both;
		mix-blend-mode: screen;
	}

	.crack-screen-flash {
		background: rgba(210, 255, 255, 0.36);
		animation: crack-screen-flash 520ms ease-out both;
		mix-blend-mode: screen;
	}

	@keyframes crack-draw {
		to {
			stroke-dashoffset: 0;
		}
	}

	@keyframes crack-flash {
		0% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	@keyframes crack-screen-flash {
		0% {
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.crack-line,
		.crack-flash,
		.crack-screen-flash {
			animation: none;
			stroke-dashoffset: 0;
		}

		.crack-flash,
		.crack-screen-flash {
			opacity: 0;
		}
	}
</style>
