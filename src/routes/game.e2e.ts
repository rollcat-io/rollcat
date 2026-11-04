import { expect, test, type Page } from '@playwright/test';

async function dragCat(page: Page, direction: 'up' | 'down'): Promise<void> {
	const box = await page.locator('.cat-pad').boundingBox();
	if (!box) throw new Error('cat pad is not laid out');
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y + (direction === 'up' ? -64 : 64), { steps: 8 });
	await page.mouse.up();
}

const MARKET_FIXTURE = {
	candles: Array.from({ length: 80 }, (_, index) => {
		const time = Math.floor(Date.now() / 1000) - (80 - index);
		return {
			time,
			open: 100 + index * 0.01,
			high: 100.2 + index * 0.01,
			low: 99.8 + index * 0.01,
			close: 100.05 + index * 0.01,
			volume: 10
		};
	})
};

test.beforeEach(async ({ page }) => {
	await page.route('**/api/market**', (route) =>
		route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify(MARKET_FIXTURE)
		})
	);
	await page.addInitScript(() => {
		class FakeWebSocket {
			onopen: (() => void) | null = null;
			onmessage: ((event: { data: string }) => void) | null = null;
			onerror: (() => void) | null = null;
			onclose: (() => void) | null = null;
			private timer: ReturnType<typeof setInterval> | null = null;

			constructor() {
				setTimeout(() => {
					this.onopen?.();
					let step = 0;
					const send = () => {
						const flat = (window as unknown as { __flatFeed?: boolean }).__flatFeed === true;
						const close = flat ? 100.6 : 100.6 - step * 0.01;
						step += 1;
						this.onmessage?.({
							data: JSON.stringify({
								e: 'kline',
								k: {
									t: Date.now(),
									o: '100.50',
									h: '100.90',
									l: '100.10',
									c: close.toFixed(2),
									v: '3.2'
								}
							})
						});
					};
					send();
					this.timer = setInterval(send, 300);
				}, 10);
			}

			close() {
				if (this.timer) clearInterval(this.timer);
				this.timer = null;
				this.onclose?.();
			}
		}

		Object.defineProperty(window, 'WebSocket', {
			value: FakeWebSocket,
			configurable: true
		});
	});
});

test('demo mode runs a complete non-blocking round', async ({ page }) => {
	test.setTimeout(40_000);
	await page.goto('/');

	await expect(page.getByText('ROLL INU', { exact: false }).first()).toBeVisible();
	await expect(page.getByRole('button', { name: /DEMO/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /LOG IN/ })).toBeVisible();

	await page.getByRole('button', { name: /DEMO/ }).click();
	const pad = page.locator('.cat-pad');
	await expect(pad).toBeVisible();
	await expect(pad).toBeEnabled({ timeout: 10_000 });
	await expect(page.locator('.cat-pad img[src*="cat-idle"]')).toBeVisible();

	await dragCat(page, 'up');
	await expect(page.locator('.stage')).toBeVisible();
	await expect(page.locator('.direction')).toContainText('UP');
	await expect(page.locator('.cat-pad img[src*="cat-spin"]')).toBeVisible();
	await expect(page.locator('.reactor img')).toBeVisible();

	await expect(page.getByText('REKT')).toBeVisible({ timeout: 15_000 });
	await expect(page.locator('.cat-pad img[src*="cat-idle"]')).toBeVisible();
	await expect(page.locator('.cat-pad')).toBeEnabled();
});

test('a flat price shows FLATLINED on a yellow circle', async ({ page }) => {
	test.setTimeout(40_000);
	await page.addInitScript(() => {
		(window as unknown as { __flatFeed?: boolean }).__flatFeed = true;
	});
	await page.goto('/');

	await page.getByRole('button', { name: /DEMO/ }).click();
	const pad = page.locator('.cat-pad');
	await expect(pad).toBeEnabled({ timeout: 10_000 });
	await dragCat(page, 'up');

	await expect(page.locator('.timer')).toHaveText('FLATLINED');
	await expect(page.locator('.timer-ring .progress')).toHaveClass(/stroke-flat/);

	await expect(page.locator('.direction')).toHaveCount(0, { timeout: 15_000 });
	await expect(page.getByText('FLATLINED')).toBeVisible();
	await expect(page.locator('.reactor img[src*="/faces/flat/"]')).toBeVisible();
	await expect(page.locator('.cat-pad img[src*="cat-idle"]')).toBeVisible();
});

test('dragging down calls DOWN', async ({ page }) => {
	test.setTimeout(20_000);
	await page.goto('/');

	await page.getByRole('button', { name: /DEMO/ }).click();
	await expect(page.locator('.cat-pad')).toBeEnabled({ timeout: 10_000 });
	await dragCat(page, 'down');

	await expect(page.locator('.direction')).toContainText('DOWN');
	await expect(page.locator('.cat-pad img[src*="cat-spin"]')).toBeVisible();
});

test('admin console is gated behind wallet auth', async ({ page }) => {
	await page.goto('/admin');
	await expect(page.getByText('ADMIN CONSOLE')).toBeVisible();
	await expect(page.getByRole('button', { name: 'CONNECT WALLET' })).toBeVisible();
});
