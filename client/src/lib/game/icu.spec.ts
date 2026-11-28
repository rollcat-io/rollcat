import { describe, expect, it } from 'vitest';
import { ICU_IMAGE, ICU_MONITOR, layoutIcu, type IcuLayout } from './icu';

/** The part of the transformed game view that is actually left visible. */
function visibleRect(layout: IcuLayout, viewportWidth: number, viewportHeight: number) {
	const { stage, clip } = layout;
	return {
		left: stage.x + (clip.left / 100) * viewportWidth * stage.scale,
		top: stage.y + (clip.top / 100) * viewportHeight * stage.scale,
		right: stage.x + (1 - clip.right / 100) * viewportWidth * stage.scale,
		bottom: stage.y + (1 - clip.bottom / 100) * viewportHeight * stage.scale
	};
}

function expectGameOnMonitor(
	layout: IcuLayout,
	viewportWidth: number,
	viewportHeight: number
): void {
	const visible = visibleRect(layout, viewportWidth, viewportHeight);
	expect(visible.left).toBeCloseTo(layout.monitor.left, 6);
	expect(visible.top).toBeCloseTo(layout.monitor.top, 6);
	expect(visible.right).toBeCloseTo(layout.monitor.left + layout.monitor.width, 6);
	expect(visible.bottom).toBeCloseTo(layout.monitor.top + layout.monitor.height, 6);
}

describe('ICU zoom-out layout', () => {
	it('lands the game exactly on the bedside monitor at the scene size', () => {
		const layout = layoutIcu(ICU_IMAGE.width, ICU_IMAGE.height);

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
