/** Constants and layout math for the losing-streak ICU cutscene. */

/** Beat after the result lands before the camera starts pulling back. */
export const ICU_TRIGGER_DELAY_MS = 700;

/** Pull-back and return speed for the camera move into the monitor. */
export const ICU_ZOOM_MS = 2200;

/** How long the scene stays open before it starts closing on its own. */
export const ICU_HOLD_MS = 7000;

/** Time allowed for the return transition before the scene unmounts. */
export const ICU_EXIT_MS = ICU_ZOOM_MS + 150;

export const ICU_IMAGE = { width: 1200, height: 678 } as const;

/**
 * Inner display in asset pixels (x 807, y 99, 282 × 208) on the 1200 × 678 scene,
 * expressed as fractions so the overlay tracks any viewport size.
 */
export const ICU_MONITOR = {
	left: 807 / ICU_IMAGE.width,
	top: 99 / ICU_IMAGE.height,
	width: 282 / ICU_IMAGE.width,
	height: 208 / ICU_IMAGE.height
} as const;

const MONITOR_ASPECT = ICU_MONITOR.width / ICU_MONITOR.height;
const MONITOR_MARGIN = 0.012;

export type IcuPhase = 'hidden' | 'shown' | 'closing';
export type IcuMode = 'scene' | 'stacked';

export interface IcuRect {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface IcuLayout {
	mode: IcuMode;
	/** Monitor display rectangle in viewport pixels. */
	monitor: IcuRect;
	/** CSS `object-position` percentages that keep the monitor in frame. */
	focus: { x: number; y: number };
	/** Transform applied to the full-screen game view. */
	stage: { x: number; y: number; scale: number };
	/** Clip inset (percent of the untransformed game view) that crops it to the monitor. */
	clip: { top: number; right: number; bottom: number; left: number; radius: number };
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/**
 * Picks an `object-position` focus for one axis so the monitor stays inside the
 * cropped scene. A value of 0.5 is used when the image fits without cropping.
 */
function focusAxis(imageSpan: number, viewSpan: number, from: number, to: number): number {
	if (imageSpan <= viewSpan) return 0.5;
	const visible = viewSpan / imageSpan;
	const leftover = 1 - visible;
	const lower = (to + MONITOR_MARGIN - visible) / leftover;
	const upper = (from - MONITOR_MARGIN) / leftover;
	return clamp(0.5, Math.max(0, lower), Math.min(1, upper));
}

/**
 * Maps the live game view onto the monitor display. The game is scaled to cover
 * the display and the overflow is clipped, so the monitor is filled edge to edge
 * with no letterboxing.
 */
export function layoutIcu(viewportWidth: number, viewportHeight: number): IcuLayout {
	const vw = Math.max(viewportWidth, 1);
	const vh = Math.max(viewportHeight, 1);
	const mode: IcuMode = vw / vh < 1 ? 'stacked' : 'scene';

	let monitor: IcuRect;
	let focus = { x: 50, y: 50 };

	if (mode === 'stacked') {
		// Portrait screens cannot show Wojak and the monitor at once in a single
		// crop, so the photo becomes a top band above a larger monitor panel.
		const width = Math.min(vw * 0.88, 460);
		const height = width / MONITOR_ASPECT;
		const top = Math.max(Math.min(vh * 0.38, vh - height - 132), Math.min(vh * 0.2, 140));
		monitor = { left: (vw - width) / 2, top, width, height };
	} else {
		const cover = Math.max(vw / ICU_IMAGE.width, vh / ICU_IMAGE.height);
		const drawWidth = ICU_IMAGE.width * cover;
		const drawHeight = ICU_IMAGE.height * cover;
		const focusX = focusAxis(drawWidth, vw, ICU_MONITOR.left, ICU_MONITOR.left + ICU_MONITOR.width);
		const focusY = focusAxis(drawHeight, vh, ICU_MONITOR.top, ICU_MONITOR.top + ICU_MONITOR.height);

		focus = { x: focusX * 100, y: focusY * 100 };
		monitor = {
			left: (vw - drawWidth) * focusX + ICU_MONITOR.left * drawWidth,
			top: (vh - drawHeight) * focusY + ICU_MONITOR.top * drawHeight,
			width: ICU_MONITOR.width * drawWidth,
			height: ICU_MONITOR.height * drawHeight
		};
	}

	const scale = Math.max(monitor.width / vw, monitor.height / vh);
	const scaledWidth = vw * scale;
	const scaledHeight = vh * scale;
	const x = monitor.left + (monitor.width - scaledWidth) / 2;
	const y = monitor.top + (monitor.height - scaledHeight) / 2;

	const localLeft = (monitor.left - x) / scale;
	const localTop = (monitor.top - y) / scale;
	const localWidth = monitor.width / scale;
	const localHeight = monitor.height / scale;
	const visualRadius = mode === 'stacked' ? 10 : 3;

	return {
		mode,
		monitor,
		focus,
		stage: { x, y, scale },
		clip: {
			top: clamp((localTop / vh) * 100, 0, 100),
			right: clamp(100 - ((localLeft + localWidth) / vw) * 100, 0, 100),
			bottom: clamp(100 - ((localTop + localHeight) / vh) * 100, 0, 100),
			left: clamp((localLeft / vw) * 100, 0, 100),
			radius: clamp(visualRadius / scale, 0, Math.min(localWidth, localHeight) / 2)
		}
	};
}
