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

test.beforeEach(async ({ page }) => {
	// Keep random cutscene rolls out of tests that are not about cutscenes.
	await page.addInitScript(() => {
		Math.random = () => 0.99;
	});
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

	await expect(page).toHaveTitle(/ROLLCAT/);
	await expect(page.getByRole('button', { name: /DEMO/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /CONNECT/ })).toBeVisible();

	await page.getByRole('button', { name: /DEMO/ }).click();
	const pad = page.locator('.cat-pad');
	await expect(pad).toBeVisible();
	await expect(pad).toBeEnabled({ timeout: 10_000 });
	await expect(page.locator('.cat-pad img[src*="cat-idle"]')).toBeVisible();

	await dragCat(page, 'up');
	await expect(page.locator('.stage')).toBeVisible();
	await expect(page.locator('.direction')).toContainText('UP');
	await expect(page.locator('.cat-pad img[src*="cat-spin"]')).toBeVisible();
	await expect(page.locator('.reactor img[src*="/faces/"]')).toBeVisible();

	await expect(page.getByText('REKT')).toBeVisible({ timeout: 15_000 });
	await expect(page.locator('.cat-pad img[src*="cat-idle"]')).toBeVisible();
	await expect(page.locator('.cat-pad')).toBeEnabled();
});

test('loss cutscenes rotate without repeating', async ({ page }) => {
	test.setTimeout(150_000);
	// Force every loss to roll a cutscene, and make the shuffle deterministic.
	await page.addInitScript(() => {
		Math.random = () => 0;
	});
	await page.goto('/');

	// Demo-only deployments start on the cat pad; full deployments need DEMO.
	const demoButton = page.getByRole('button', { name: /DEMO/ });
	if (await demoButton.count()) await demoButton.click();
	const pad = page.locator('.cat-pad');
	const hud = page.locator(
		'.icu-hud, .winning-son-hud, .ghost-tv-hud, .ooga-booga-hud, .ourlana-hud'
	);
	const seen = new Set<string>();

	async function loseRound(): Promise<void> {
		await expect(pad).toBeEnabled({ timeout: 12_000 });
		await dragCat(page, 'up');
		await expect(page.locator('.direction')).toHaveCount(1, { timeout: 3_000 });
		await expect(page.locator('.direction')).toHaveCount(0, { timeout: 15_000 });
	}

	async function loseIntoCutscene(): Promise<string> {
		await loseRound();
		await expect(page.locator('.game-screen.cutscene-zoomed')).toHaveCount(1, { timeout: 6_000 });
		await expect(hud).toBeVisible();

		const classes = (await hud.first().getAttribute('class')) ?? '';
		const id = classes.includes('icu-hud')
			? 'icu'
			: classes.includes('winning-son-hud')
				? 'winning-son'
				: classes.includes('ghost-tv-hud')
					? 'ghost-tv'
					: classes.includes('ourlana-hud')
						? 'ourlana'
						: 'ooga-booga';
		expect(seen.has(id)).toBe(false);
		seen.add(id);
		return id;
	}

	async function dismiss(): Promise<void> {
		await page.getByRole('button', { name: 'Dismiss the cutscene' }).click();
		await expect(hud).toHaveCount(0, { timeout: 6_000 });
		await expect(page.locator('.game-screen')).not.toHaveClass(/cutscene-zoomed/);
		await expect(page.locator('.game-screen')).not.toHaveAttribute('inert');
	}

	const first = await loseIntoCutscene();
	expect(['icu', 'winning-son', 'ghost-tv', 'ooga-booga', 'ourlana']).toContain(first);

	if (first === 'icu') {
		await expect(page.getByText('DOWN BAD')).toBeVisible();
		await expect(page.locator('.icu-hud .icu-ecg-trace')).toBeVisible();
	} else if (first === 'winning-son') {
		await expect(page.getByText('NOT WINNING')).toBeVisible();
	} else if (first === 'ghost-tv') {
		await expect(page.getByText('SEVEN DAYS')).toBeVisible();
	} else if (first === 'ourlana') {
		await expect(page.getByText('TOVARISHCH REKT')).toBeVisible();
	} else {
		await expect(page.getByText('OOGA BOOGA')).toBeVisible();
	}

	await dismiss();
	await loseIntoCutscene();
	await dismiss();
	await loseIntoCutscene();
	await dismiss();
	await loseIntoCutscene();
	await dismiss();
	await loseIntoCutscene();

	expect(seen.size).toBe(5);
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

test('swipe arrows appear only for taps and long presses', async ({ page }) => {
	test.setTimeout(20_000);
	await page.goto('/');

	await page.getByRole('button', { name: /DEMO/ }).click();
	const pad = page.locator('.cat-pad');
	await expect(pad).toBeEnabled({ timeout: 10_000 });

	// Hidden during normal play so experienced players can swipe cleanly.
	await expect(page.locator('.swipe-arrow-up')).toHaveCSS('opacity', '0');
	await expect(page.locator('.swipe-arrow-down')).toHaveCSS('opacity', '0');

	const box = await pad.boundingBox();
	if (!box) throw new Error('cat pad is not laid out');
	const cx = box.x + box.width / 2;
	const cy = box.y + box.height / 2;

	// A quick tap reveals the guide without placing a bet.
	await page.mouse.click(cx, cy);
	await expect(page.locator('.cat-dial')).toHaveClass(/guide/);
	await expect(page.locator('.swipe-arrow-up')).toHaveCSS('opacity', '0.85');
	await expect(page.locator('.swipe-arrow-down')).toHaveCSS('opacity', '0.85');
	await expect(page.locator('.cat-bob')).toHaveCSS('animation-name', /guide-bob/);
	await expect(page.locator('.direction')).toHaveCount(0);

	// The guide fades out again...
	await expect(page.locator('.cat-dial')).not.toHaveClass(/guide/, { timeout: 3_000 });

	// ...but holding still brings it back before release.
	await page.mouse.move(cx, cy);
	await page.mouse.down();
	await expect(page.locator('.cat-dial')).toHaveClass(/guide/, { timeout: 2_000 });
	await page.mouse.up();
});

test('admin console is gated behind wallet auth', async ({ page }) => {
	await page.goto('/admin');
	await expect(page.getByText('ADMIN CONSOLE')).toBeVisible();
	await expect(page.getByRole('button', { name: 'CONNECT WALLET' })).toBeVisible();
});
