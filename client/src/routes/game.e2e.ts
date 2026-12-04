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
			static readonly OPEN = 1;
			readyState = 0;
			onopen: (() => void) | null = null;
			onmessage: ((event: { data: string }) => void) | null = null;
			onerror: (() => void) | null = null;
			onclose: (() => void) | null = null;
			private timer: ReturnType<typeof setInterval> | null = null;
			private step = 0;

			constructor() {
				setTimeout(() => {
					this.readyState = FakeWebSocket.OPEN;
					this.onopen?.();
				}, 10);
			}

			send(raw: string) {
				const message = JSON.parse(raw) as { type?: string; id?: string };
				if (message.type === 'connection_init') {
					setTimeout(() => this.emit({ type: 'connection_ack' }), 0);
				} else if (message.type === 'subscribe') {
					if (message.id === 'market-candles') this.startFeed();
					else if (message.id === 'social-feed') this.emitSocialFeed();
				}
			}

			private startFeed() {
				if (this.timer) return;
				this.emitCandle();
				this.timer = setInterval(() => this.emitCandle(), 300);
			}

			private emitSocialFeed() {
				this.emit({
					id: 'social-feed',
					type: 'next',
					payload: {
						data: {
							socialFeed: {
								rollStats: { wins: 0, losses: 0, up: 0, down: 0, side: 0 },
								recentGames: [],
								leaderboard: { winners: [], losers: [] },
								onlineCount: 1,
								housePnl: '0',
								winningsAvailable: null
							}
						}
					}
				});
			}

			private emitCandle() {
				const flat = (window as unknown as { __flatFeed?: boolean }).__flatFeed === true;
				const close = flat ? 100.6 : 100.6 - this.step * 0.01;
				this.step += 1;
				this.emit({
					id: 'market-candles',
					type: 'next',
					payload: {
						data: {
							candles: {
								time: Math.floor(Date.now() / 1000),
								open: 100.5,
								high: 100.9,
								low: 100.1,
								close: Number(close.toFixed(2)),
								volume: 3.2
							}
						}
					}
				});
			}

			private emit(message: unknown) {
				this.onmessage?.({ data: JSON.stringify(message) });
			}

			close() {
				this.readyState = 3;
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

test('loss events rotate without repeating', async ({ page }) => {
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
	const roaming = page.locator('.stage.cat-roaming');
	const seen = new Set<string>();

	async function loseRound(): Promise<void> {
		await expect(pad).toBeEnabled({ timeout: 12_000 });
		await dragCat(page, 'up');
		await expect(page.locator('.direction')).toHaveCount(1, { timeout: 3_000 });
		await expect(page.locator('.direction')).toHaveCount(0, { timeout: 15_000 });
	}

	async function loseIntoEvent(): Promise<string> {
		await loseRound();
		await expect
			.poll(async () => (await hud.count()) + (await roaming.count()), { timeout: 6_000 })
			.toBeGreaterThan(0);

		if ((await roaming.count()) > 0) {
			expect(seen.has('stop-it-bro')).toBe(false);
			seen.add('stop-it-bro');
			return 'stop-it-bro';
		}

		await expect(page.locator('.game-screen.cutscene-zoomed')).toHaveCount(1);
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

	async function dismiss(id: string): Promise<void> {
		if (id === 'stop-it-bro') {
			await expect(roaming).toHaveCount(0, { timeout: 12_000 });
			await expect(page.locator('.game-screen')).not.toHaveAttribute('inert');
			return;
		}
		await page.getByRole('button', { name: 'Dismiss the cutscene' }).click();
		await expect(hud).toHaveCount(0, { timeout: 6_000 });
		await expect(page.locator('.game-screen')).not.toHaveClass(/cutscene-zoomed/);
		await expect(page.locator('.game-screen')).not.toHaveAttribute('inert');
	}

	let current = await loseIntoEvent();
	expect(['icu', 'winning-son', 'ghost-tv', 'ooga-booga', 'ourlana', 'stop-it-bro']).toContain(
		current
	);

	if (current === 'icu') {
		await expect(page.getByText('DOWN BAD')).toBeVisible();
		await expect(page.locator('.icu-hud .icu-ecg-trace')).toBeVisible();
	} else if (current === 'winning-son') {
		await expect(page.getByText('NOT WINNING')).toBeVisible();
	} else if (current === 'ghost-tv') {
		await expect(page.getByText('SEVEN DAYS')).toBeVisible();
	} else if (current === 'ourlana') {
		await expect(page.getByText('TOVARISHCH REKT')).toBeVisible();
	} else if (current === 'stop-it-bro') {
		await expect(page.getByText('stop it bro')).toBeVisible();
		// The cat easter egg must not zoom the chart into a scene.
		await expect(page.locator('.game-screen')).not.toHaveClass(/cutscene-zoomed/);
	} else {
		await expect(page.getByText('OOGA BOOGA')).toBeVisible();
	}

	await dismiss(current);
	for (let i = 0; i < 5; i += 1) {
		current = await loseIntoEvent();
		await dismiss(current);
	}

	expect(seen.size).toBe(6);
});

test('the cat dial roams and dodges the cursor', async ({ page }) => {
	test.setTimeout(90_000);
	await page.addInitScript(() => {
		Math.random = () => 0;
	});
	await page.goto('/');

	const demoButton = page.getByRole('button', { name: /DEMO/ });
	if (await demoButton.count()) await demoButton.click();
	const pad = page.locator('.cat-pad');

	async function loseRound(): Promise<void> {
		await expect(pad).toBeEnabled({ timeout: 12_000 });
		await dragCat(page, 'up');
		await expect(page.locator('.direction')).toHaveCount(1, { timeout: 3_000 });
		await expect(page.locator('.direction')).toHaveCount(0, { timeout: 15_000 });
	}

	// The deterministic rotation opens on ICU, then hands out the cat roam.
	await loseRound();
	await expect(page.locator('.icu-hud')).toBeVisible({ timeout: 6_000 });
	await page.getByRole('button', { name: 'Dismiss the cutscene' }).click();
	await expect(page.locator('.icu-hud')).toHaveCount(0, { timeout: 6_000 });

	await loseRound();
	const roamingCat = page.locator('.stage.cat-roaming');
	await expect(roamingCat).toBeVisible({ timeout: 6_000 });
	await expect(page.getByText('stop it bro')).toBeVisible();
	// The easter egg must not zoom the chart into a cutscene.
	await expect(page.locator('.game-screen')).not.toHaveClass(/cutscene-zoomed/);

	const before = await roamingCat.boundingBox();
	if (!before) throw new Error('roaming cat is not laid out');
	const pointerX = before.x + before.width / 2;
	const pointerY = before.y + before.height / 2;
	await page.mouse.move(pointerX, pointerY);

	await expect
		.poll(async () => {
			const after = await roamingCat.boundingBox();
			if (!after) return 0;
			const centerX = after.x + after.width / 2;
			const centerY = after.y + after.height / 2;
			return Math.hypot(centerX - pointerX, centerY - pointerY);
		})
		.toBeGreaterThan(160);

	// The cat escaped and is still roaming instead of starting a new round.
	await expect(roamingCat).toBeVisible();
	await expect(roamingCat).toHaveCount(0, { timeout: 12_000 });
	await expect(pad).toBeEnabled({ timeout: 5_000 });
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
