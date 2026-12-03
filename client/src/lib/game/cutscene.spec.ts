import { describe, expect, it } from 'vitest';
import {
	BURJ_IMAGE,
	BURJ_TOP_INSET,
	BURJ_TOWER,
	DUBAI_MARGIN_X,
	DUBAI_MARGIN_Y,
	CUTSCENES,
	CUTSCENE_IDS,
	GHOST_TV_IMAGE,
	ICU_IMAGE,
	ICU_MONITOR,
	OOGA_BOOGA_IMAGE,
	OOGA_BOOGA_MOON,
	OURLANA_IMAGE,
	OURLANA_SCREEN_ASPECT,
	WINNING_SON_IMAGE,
	enabledCutsceneIds,
	layoutCutscene,
	layoutDubai,
	layoutGhostTv,
	layoutIcu,
	layoutOogaBooga,
	layoutOurlana,
	layoutWinningSon,
	toClipPath,
	type CutsceneLayout
} from './cutscene';

/** The part of the transformed game view that is actually left visible. */
function visibleRect(layout: CutsceneLayout, viewportWidth: number, viewportHeight: number) {
	if (layout.clip.kind !== 'rect') throw new Error('expected a rectangular clip');
	const { stage, clip } = layout;
	return {
		left: stage.x + (clip.left / 100) * viewportWidth * stage.scale,
		top: stage.y + (clip.top / 100) * viewportHeight * stage.scale,
		right: stage.x + (1 - clip.right / 100) * viewportWidth * stage.scale,
		bottom: stage.y + (1 - clip.bottom / 100) * viewportHeight * stage.scale
	};
}

function expectGameOnMonitor(
	layout: CutsceneLayout,
	viewportWidth: number,
	viewportHeight: number
): void {
	const visible = visibleRect(layout, viewportWidth, viewportHeight);
	expect(visible.left).toBeCloseTo(layout.monitor.left, 6);
	expect(visible.top).toBeCloseTo(layout.monitor.top, 6);
	expect(visible.right).toBeCloseTo(layout.monitor.left + layout.monitor.width, 6);
	expect(visible.bottom).toBeCloseTo(layout.monitor.top + layout.monitor.height, 6);
}

function expectGameOnCorners(
	layout: CutsceneLayout,
	viewportWidth: number,
	viewportHeight: number
): void {
	if (layout.clip.kind !== 'polygon') throw new Error('expected a polygon clip');
	layout.clip.points.forEach((point, index) => {
		expect(layout.stage.x + (point.x / 100) * viewportWidth * layout.stage.scale).toBeCloseTo(
			layout.corners[index].x,
			6
		);
		expect(layout.stage.y + (point.y / 100) * viewportHeight * layout.stage.scale).toBeCloseTo(
			layout.corners[index].y,
			6
		);
	});
}

describe('ICU zoom-out layout', () => {
	it('lands the game exactly on the bedside monitor at the scene size', () => {
		const layout = layoutIcu(ICU_IMAGE.width, ICU_IMAGE.height);

		expect(layout.id).toBe('icu');
		expect(layout.mode).toBe('scene');
		expect(layout.monitor.left).toBeCloseTo(ICU_MONITOR.left * ICU_IMAGE.width, 6);
		expect(layout.monitor.top).toBeCloseTo(ICU_MONITOR.top * ICU_IMAGE.height, 6);
		expect(layout.monitor.width).toBeCloseTo(ICU_MONITOR.width * ICU_IMAGE.width, 6);
		expect(layout.monitor.height).toBeCloseTo(ICU_MONITOR.height * ICU_IMAGE.height, 6);
		expectGameOnMonitor(layout, ICU_IMAGE.width, ICU_IMAGE.height);
	});

	it('fills any monitor aspect with a cover crop', () => {
		const layout = layoutIcu(1440, 900);

		expect(layout.stage.scale).toBeGreaterThan(layout.monitor.width / 1440);
		expect(layout.clip.kind).toBe('rect');
		if (layout.clip.kind !== 'rect') return;
		expect(layout.clip.left).toBeGreaterThan(0);
		expectGameOnMonitor(layout, 1440, 900);
	});

	it('shifts a narrow scene crop so the monitor stays on screen', () => {
		const layout = layoutIcu(1024, 768);

		expect(layout.mode).toBe('scene');
		expect(layout.focus.x).toBeGreaterThan(50);
		expect(layout.monitor.left).toBeGreaterThanOrEqual(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThanOrEqual(1024);
		expectGameOnMonitor(layout, 1024, 768);
	});

	it('uses a stacked monitor panel on portrait screens', () => {
		const layout = layoutIcu(390, 844);

		expect(layout.mode).toBe('stacked');
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(390);
		expect(layout.monitor.top).toBeGreaterThan(200);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(844 - 120);
		expectGameOnMonitor(layout, 390, 844);
	});
});

describe('winning-son layout', () => {
	it('maps the game onto the drawn monitor at the source image size', () => {
		const layout = layoutWinningSon(WINNING_SON_IMAGE.width, WINNING_SON_IMAGE.height);

		expect(layout.id).toBe('winning-son');
		expect(layout.mode).toBe('scene');
		expect(layout.clip.kind).toBe('polygon');
		expect(layout.corners[0].x).toBeCloseTo(1436, 6);
		expect(layout.corners[0].y).toBeCloseTo(353, 6);
		expect(layout.corners[2].x).toBeCloseTo(1849, 6);
		expect(layout.corners[2].y).toBeCloseTo(697, 6);
		expectGameOnCorners(layout, WINNING_SON_IMAGE.width, WINNING_SON_IMAGE.height);
	});

	it('keeps the whole meme visible and clips the game to the tilted screen', () => {
		const layout = layoutWinningSon(1440, 900);
		const clip = toClipPath(layout.clip);

		expect(layout.mode).toBe('scene');
		expect(clip.startsWith('polygon(')).toBe(true);
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.top).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(1440);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(900);
		expectGameOnCorners(layout, 1440, 900);
	});

	it('uses a stacked monitor panel on portrait screens', () => {
		const layout = layoutWinningSon(390, 844);

		expect(layout.mode).toBe('stacked');
		expect(layout.clip.kind).toBe('rect');
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(390);
		expect(layout.monitor.top).toBeGreaterThan(200);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(844 - 120);
		expectGameOnMonitor(layout, 390, 844);
	});
});

describe('ghost tv layout', () => {
	it('centers the CRT and maps the game onto it', () => {
		const layout = layoutGhostTv(1440, 900);

		expect(layout.id).toBe('ghost-tv');
		expect(layout.mode).toBe('scene');
		expect(layout.monitor.width).toBeLessThanOrEqual(620);
		expect(layout.monitor.height).toBeCloseTo(layout.monitor.width * 0.625, 6);
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(1440);
		expect(layout.monitor.top).toBeGreaterThan(0);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(900);
		expectGameOnMonitor(layout, 1440, 900);
	});

	it('keeps a smaller CRT on portrait screens', () => {
		const layout = layoutGhostTv(390, 844);

		expect(layout.mode).toBe('scene');
		expect(layout.monitor.width).toBeLessThanOrEqual(390 * 0.86);
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(390);
		expect(layout.monitor.top).toBeGreaterThan(100);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(844 - 120);
		expectGameOnMonitor(layout, 390, 844);
	});

	it('keeps the source art aspect for the actor', () => {
		expect(GHOST_TV_IMAGE.width / GHOST_TV_IMAGE.height).toBeCloseTo(417 / 1004, 6);
	});
});

describe('ooga-booga layout', () => {
	it('puts the live game inside the moon at the source size', () => {
		const layout = layoutOogaBooga(OOGA_BOOGA_IMAGE.width, OOGA_BOOGA_IMAGE.height);

		expect(layout.id).toBe('ooga-booga');
		expect(layout.mode).toBe('scene');
		expect(layout.monitor.left).toBeCloseTo(OOGA_BOOGA_MOON.left * OOGA_BOOGA_IMAGE.width, 6);
		expect(layout.monitor.top).toBeCloseTo(OOGA_BOOGA_MOON.top * OOGA_BOOGA_IMAGE.height, 6);
		expect(layout.monitor.width).toBeCloseTo(OOGA_BOOGA_MOON.width * OOGA_BOOGA_IMAGE.width, 6);
		expect(layout.monitor.height).toBeCloseTo(OOGA_BOOGA_MOON.height * OOGA_BOOGA_IMAGE.height, 6);
		expect(layout.clip.kind).toBe('rect');
		if (layout.clip.kind === 'rect') {
			expect(layout.clip.radius * layout.stage.scale).toBeCloseTo(layout.monitor.width / 2, 6);
		}
		expectGameOnMonitor(layout, OOGA_BOOGA_IMAGE.width, OOGA_BOOGA_IMAGE.height);
	});

	it('keeps the moon in frame on a tall landscape screen', () => {
		const layout = layoutOogaBooga(1024, 900);

		expect(layout.mode).toBe('scene');
		expect(layout.focus.x).toBeGreaterThan(50);
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThanOrEqual(1024);
		expect(layout.monitor.top).toBeGreaterThanOrEqual(0);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThanOrEqual(900);
		expectGameOnMonitor(layout, 1024, 900);
	});

	it('uses a cave panel on portrait screens', () => {
		const layout = layoutOogaBooga(390, 844);

		expect(layout.mode).toBe('stacked');
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(390);
		expect(layout.monitor.top).toBeGreaterThan(200);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(844 - 120);
		expectGameOnMonitor(layout, 390, 844);
	});
});

describe('ourlana layout', () => {
	it('centers the broadcast panel over the portrait on landscape screens', () => {
		const layout = layoutOurlana(1440, 900);

		expect(layout.id).toBe('ourlana');
		expect(layout.mode).toBe('scene');
		expect(layout.clip.kind).toBe('rect');
		expect(layout.monitor.height).toBeCloseTo(layout.monitor.width / OURLANA_SCREEN_ASPECT, 6);
		expect(layout.monitor.left).toBeCloseTo((1440 - layout.monitor.width) / 2, 6);
		expect(layout.monitor.top).toBeGreaterThan(0);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(900);
		expectGameOnMonitor(layout, 1440, 900);
	});

	it('keeps the panel inside a short landscape screen', () => {
		const layout = layoutOurlana(1024, 600);

		expect(layout.mode).toBe('scene');
		expect(layout.monitor.top).toBeGreaterThanOrEqual(0);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(600);
		expectGameOnMonitor(layout, 1024, 600);
	});

	it('stacks the portrait above the panel on tall screens', () => {
		const layout = layoutOurlana(390, 844);

		expect(layout.mode).toBe('stacked');
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(390);
		expect(layout.monitor.top).toBeGreaterThan(200);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(844 - 160);
		expectGameOnMonitor(layout, 390, 844);
	});

	it('keeps the propaganda portrait at its source aspect', () => {
		expect(OURLANA_IMAGE.width / OURLANA_IMAGE.height).toBeCloseTo(1920 / 1129, 6);
	});
});

describe('dubai layout', () => {
	it('leaves a margin around the tower at the source size', () => {
		const layout = layoutDubai(BURJ_IMAGE.width, BURJ_IMAGE.height);
		const towerWidth = BURJ_TOWER.width * BURJ_IMAGE.width;
		const towerHeight = BURJ_TOWER.height * BURJ_IMAGE.height;
		const towerCenter = (BURJ_TOWER.left + BURJ_TOWER.width / 2) * BURJ_IMAGE.width;
		const marginX = Math.max(10, towerWidth * DUBAI_MARGIN_X);
		const marginY = Math.max(12, towerHeight * DUBAI_MARGIN_Y);

		expect(layout.id).toBe('dubai');
		expect(layout.mode).toBe('scene');
		expect(layout.clip.kind).toBe('rect');
		expect(layout.monitor.width).toBeCloseTo(towerWidth + marginX * 2, 6);
		expect(layout.monitor.height).toBeCloseTo(towerHeight + marginY, 6);
		expect(layout.monitor.top).toBeCloseTo(BURJ_TOP_INSET - marginY, 6);
		expect(layout.monitor.left + layout.monitor.width / 2).toBeCloseTo(towerCenter, 6);
		expectGameOnMonitor(layout, BURJ_IMAGE.width, BURJ_IMAGE.height);
	});

	it('keeps the traced tower chart centered and inside a portrait screen', () => {
		const layout = layoutDubai(390, 844);

		expect(layout.mode).toBe('scene');
		expect(layout.monitor.left).toBeGreaterThan(0);
		expect(layout.monitor.left + layout.monitor.width).toBeLessThan(390);
		expect(layout.monitor.top).toBeGreaterThanOrEqual(0);
		expect(layout.monitor.top + layout.monitor.height).toBeLessThan(844);
		expectGameOnMonitor(layout, 390, 844);
	});
});

describe('cutscene registry', () => {
	it('dispatches to the requested scene', () => {
		expect(layoutCutscene('icu', 1440, 900).id).toBe('icu');
		expect(layoutCutscene('winning-son', 1440, 900).id).toBe('winning-son');
		expect(layoutCutscene('ghost-tv', 1440, 900).id).toBe('ghost-tv');
		expect(layoutCutscene('ooga-booga', 1440, 900).id).toBe('ooga-booga');
		expect(layoutCutscene('ourlana', 1440, 900).id).toBe('ourlana');
		expect(layoutCutscene('dubai', 1440, 900).id).toBe('dubai');
	});

	it('gives every scene its own stinger and timing', () => {
		expect(CUTSCENE_IDS).toHaveLength(6);
		expect(CUTSCENES.icu.sound).toBe('icu-scream');
		expect(CUTSCENES['winning-son'].sound).toBe('lose-rage');
		expect(CUTSCENES['ghost-tv'].sound).toBe('horror-scream');
		expect(CUTSCENES['ooga-booga'].sound).toBe('ooga-booga');
		expect(CUTSCENES.ourlana.sound).toBe('ourlana-anthem');
		expect(CUTSCENES.dubai.sound).toBe('habibi-come-to-dubai');
		expect(CUTSCENES.icu.soundAt).toBe('trigger');
		expect(CUTSCENES['winning-son'].soundAt).toBe('trigger');
		expect(CUTSCENES['ghost-tv'].soundAt).toBe('reveal');
		expect(CUTSCENES['ooga-booga'].soundAt).toBe('trigger');
		expect(CUTSCENES.ourlana.soundAt).toBe('trigger');
		expect(CUTSCENES.dubai.soundAt).toBe('reveal');
		expect(CUTSCENES['ghost-tv'].crackMs).toBeGreaterThan(0);
		expect(CUTSCENES['ghost-tv'].soundDelayMs).toBeGreaterThanOrEqual(CUTSCENES['ghost-tv'].zoomMs);
		expect(CUTSCENES.icu.zoomMs).toBeGreaterThan(0);
		expect(CUTSCENES['winning-son'].zoomMs).toBeGreaterThan(0);
		expect(CUTSCENES['ghost-tv'].zoomMs).toBeGreaterThan(0);
		expect(CUTSCENES['ghost-tv'].exitMs).toBeGreaterThan(CUTSCENES['ghost-tv'].zoomMs);
		expect(CUTSCENES['ooga-booga'].triggerDelayMs).toBe(0);
		expect(CUTSCENES['ooga-booga'].holdMs).toBeGreaterThanOrEqual(9_000);
		expect(CUTSCENES.ourlana.zoomMs).toBeGreaterThan(0);
		expect(CUTSCENES.ourlana.holdMs).toBeGreaterThan(7_000);
		expect(CUTSCENES.ourlana.exitMs).toBeGreaterThan(CUTSCENES.ourlana.zoomMs);
		expect(CUTSCENES.dubai.zoomMs).toBeGreaterThan(0);
		expect(CUTSCENES.dubai.holdMs).toBeGreaterThan(7_000);
		expect(CUTSCENES.dubai.exitMs).toBeGreaterThan(CUTSCENES.dubai.zoomMs);
	});

	it('filters disabled scenes out of the rotation', () => {
		expect(
			enabledCutsceneIds({
				icu: true,
				'winning-son': false,
				'ghost-tv': true,
				'ooga-booga': false,
				ourlana: false,
				dubai: false
			})
		).toEqual(['icu', 'ghost-tv']);
		expect(
			enabledCutsceneIds({
				icu: false,
				'winning-son': false,
				'ghost-tv': false,
				'ooga-booga': false,
				ourlana: false,
				dubai: false
			})
		).toEqual([]);
		expect(enabledCutsceneIds({})).toEqual(CUTSCENE_IDS);
	});
});
