import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';

import DepositAddress from './DepositAddress.svelte';
import '../../../routes/layout.css';

const ADDRESS = '9xQeWvG816bUx9EPfPq8k7JGZ1J3aH9nFyW6n4vC2mBs';

function measure(container: HTMLElement) {
	const button = container.querySelector('button') as HTMLElement;
	const addressSpan = button.querySelector('span') as HTMLElement;
	const buttonRect = button.getBoundingClientRect();
	const addressRect = addressSpan.getBoundingClientRect();
	return {
		buttonWidth: buttonRect.width,
		buttonHeight: buttonRect.height,
		addressLeft: addressRect.left,
		addressTop: addressRect.top,
		addressHeight: addressRect.height
	};
}

describe('DepositAddress layout', () => {
	for (const width of [160, 260, 340]) {
		it(`does not resize when copied toggles at ${width}px`, async () => {
			const screen = await render(DepositAddress, {
				address: ADDRESS,
				copied: false,
				oncopy: () => {}
			});
			screen.container.style.width = `${width}px`;

			const before = measure(screen.container);

			await screen.rerender({ address: ADDRESS, copied: true, oncopy: () => {} });

			const after = measure(screen.container);

			expect(before.buttonWidth).toBe(width);
			expect(after.buttonWidth).toBe(before.buttonWidth);
			expect(after.buttonHeight).toBe(before.buttonHeight);
			expect(after.addressLeft).toBe(before.addressLeft);
			expect(after.addressTop).toBe(before.addressTop);
			expect(after.addressHeight).toBe(before.addressHeight);
		});
	}
});
