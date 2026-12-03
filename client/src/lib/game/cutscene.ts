/** Constants and layout math for the randomly triggered losing cutscenes. */

export type CutsceneId = 'icu' | 'winning-son' | 'ghost-tv' | 'ooga-booga' | 'ourlana' | 'dubai';
export type LossEventId = CutsceneId | 'stop-it-bro';
export type CutscenePhase = 'hidden' | 'cracking' | 'shown' | 'closing';
export type CutsceneMode = 'scene' | 'stacked';

export interface CutsceneRect {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface CutscenePoint {
	x: number;
	y: number;
}

export type CutsceneClip =
	| {
			kind: 'rect';
			top: number;
			right: number;
			bottom: number;
			left: number;
			radius: number;
	  }
	| { kind: 'polygon'; points: CutscenePoint[] };

export interface CutsceneLayout {
	id: CutsceneId;
	mode: CutsceneMode;
	viewport: { width: number; height: number };
	/** Axis-aligned bounds of the in-scene screen that hosts the live game. */
	monitor: CutsceneRect;
	/** Four corners of that screen, clockwise from the top left. */
	corners: CutscenePoint[];
	/** CSS `object-position` percentages that keep the screen in frame. */
	focus: { x: number; y: number };
	/** Transform applied to the full-screen game view. */
	stage: { x: number; y: number; scale: number };
	/** Clip applied to the game view in its untransformed local space. */
	clip: CutsceneClip;
	/** Camera move duration for this scene. */
	zoomMs: number;
}

export interface CutsceneDefinition {
	id: CutsceneId;
	image: string;
	triggerDelayMs: number;
	/** In-screen damage beat before the camera pulls back. */
	crackMs: number;
	zoomMs: number;
	holdMs: number;
	exitMs: number;
	sound:
		| 'icu-scream'
		| 'lose-rage'
		| 'horror-scream'
		| 'ooga-booga'
		| 'ourlana-anthem'
		| 'habibi-come-to-dubai';
	/** Play the stinger on the loss, or after the camera reach the screen. */
	soundAt: 'trigger' | 'reveal';
	/** Delay from the reveal before a `reveal` stinger fires. */
	soundDelayMs: number;
	layout: (viewportWidth: number, viewportHeight: number) => CutsceneLayout;
}

/** Beat after the result lands before the camera starts pulling back. */
export const CUTSCENE_TRIGGER_DELAY_MS = 700;

/** Pull-back and return speed for the camera moves. */
export const ICU_ZOOM_MS = 2200;
export const WINNING_SON_ZOOM_MS = 1850;
export const GHOST_TV_ZOOM_MS = 1500;
export const GHOST_TV_TRIGGER_DELAY_MS = 250;
export const GHOST_TV_CRACK_MS = 800;
export const GHOST_TV_SCREAM_DELAY_MS = GHOST_TV_ZOOM_MS;
export const OOGA_BOOGA_ZOOM_MS = 1400;
/** The 10-second soundtrack fires with the loss, and the scene appears at once. */
export const OOGA_BOOGA_TRIGGER_DELAY_MS = 0;
export const OURLANA_ZOOM_MS = 2000;
export const OURLANA_TRIGGER_DELAY_MS = CUTSCENE_TRIGGER_DELAY_MS;
export const DUBAI_ZOOM_MS = 1600;
export const DUBAI_TRIGGER_DELAY_MS = CUTSCENE_TRIGGER_DELAY_MS;
/** The roaming cat uses the loss roll but never zooms the game out. */
export const STOP_IT_BRO_TRIGGER_DELAY_MS = CUTSCENE_TRIGGER_DELAY_MS;

/** How long each scene stays open before it starts closing on its own. */
export const ICU_HOLD_MS = 7000;
export const WINNING_SON_HOLD_MS = 6800;
export const GHOST_TV_HOLD_MS = 8000;
export const OOGA_BOOGA_HOLD_MS = 9800;
export const OURLANA_HOLD_MS = 8600;
export const DUBAI_HOLD_MS = 9200;
export const STOP_IT_BRO_HOLD_MS = 6500;

/** Time allowed for the return transition before the scene unmounts. */
export const ICU_EXIT_MS = ICU_ZOOM_MS + 150;
export const WINNING_SON_EXIT_MS = WINNING_SON_ZOOM_MS + 150;
export const GHOST_TV_EXIT_MS = GHOST_TV_ZOOM_MS + 150;
export const OOGA_BOOGA_EXIT_MS = OOGA_BOOGA_ZOOM_MS + 150;
export const OURLANA_EXIT_MS = OURLANA_ZOOM_MS + 150;
export const DUBAI_EXIT_MS = DUBAI_ZOOM_MS + 150;

export const ICU_IMAGE = { width: 1200, height: 678, src: '/scene/icu.webp' } as const;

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

export const WINNING_SON_IMAGE = {
	width: 2000,
	height: 1116,
	src: '/scene/winning-son.webp'
} as const;

export const GHOST_TV_IMAGE = {
	width: 417,
	height: 1004,
	src: '/scene/ghost-girl.webp'
} as const;

export const OOGA_BOOGA_IMAGE = {
	width: 1280,
	height: 720,
	src: '/scene/ooga-booga.webp'
} as const;

export const OURLANA_IMAGE = {
	width: 1920,
	height: 1129,
	src: '/scene/ourlana.webp'
} as const;

/** Burj Khalifa at night by Robert Bock (CC0), the Dubai pump backdrop. */
export const BURJ_IMAGE = {
	width: 1920,
	height: 1280,
	src: '/scene/burj-khalifa.webp'
} as const;

/** `object-position` used for the scene photo, shared with the chart alignment. */
export const BURJ_FOCUS = { x: 48, y: 0 } as const;

/** Keeps the photo's clipped spire tip below the top edge so the chart can draw it. */
export const BURJ_TOP_INSET = 24;

/** Tower bounds in source-image fractions: spire top to the visible base. */
export const BURJ_TOWER = {
	left: 850 / BURJ_IMAGE.width,
	top: 0,
	width: 116 / BURJ_IMAGE.width,
	height: 910 / BURJ_IMAGE.height
} as const;

/** Extra room between the tower silhouette and the candle frame. */
export const DUBAI_MARGIN_X = 0.18;
export const DUBAI_MARGIN_Y = 0.025;

/** The distressed hammer-and-sickle seal that marks the people's broadcast. */
export const OURLANA_EMBLEM = {
	width: 1024,
	height: 1024,
	src: '/scene/ourlana-emblem.webp'
} as const;

/** Aspect ratio of the framed broadcast panel that hosts the live chart. */
export const OURLANA_SCREEN_ASPECT = 1.58;

/** The pale moon that hosts the live game, in source image pixels. */
export const OOGA_BOOGA_MOON = {
	left: 916 / OOGA_BOOGA_IMAGE.width,
	top: 58 / OOGA_BOOGA_IMAGE.height,
	width: 178 / OOGA_BOOGA_IMAGE.width,
	height: 178 / OOGA_BOOGA_IMAGE.height
} as const;

const OOGA_BOOGA_PANEL_ASPECT = 1.4;

/**
 * Interior of the blank monitor in the meme, clockwise from its top-left corner.
 * Fractions of the source image keep the mapping exact at any viewport size.
 */
export const WINNING_SON_SCREEN = [
	{ x: 1436 / WINNING_SON_IMAGE.width, y: 353 / WINNING_SON_IMAGE.height },
	{ x: 1843 / WINNING_SON_IMAGE.width, y: 409 / WINNING_SON_IMAGE.height },
	{ x: 1849 / WINNING_SON_IMAGE.width, y: 697 / WINNING_SON_IMAGE.height },
	{ x: 1427 / WINNING_SON_IMAGE.width, y: 613 / WINNING_SON_IMAGE.height }
] as const;

const MONITOR_ASPECT = ICU_MONITOR.width / ICU_MONITOR.height;
const MONITOR_MARGIN = 0.012;

const winningSonWidth =
	(WINNING_SON_SCREEN[1].x -
		WINNING_SON_SCREEN[0].x +
		(WINNING_SON_SCREEN[2].x - WINNING_SON_SCREEN[3].x)) /
	2;
const winningSonHeight =
	(WINNING_SON_SCREEN[3].y -
		WINNING_SON_SCREEN[0].y +
		(WINNING_SON_SCREEN[2].y - WINNING_SON_SCREEN[1].y)) /
	2;
const WINNING_SON_SCREEN_ASPECT =
	(winningSonWidth * WINNING_SON_IMAGE.width) / (winningSonHeight * WINNING_SON_IMAGE.height);

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

function boundsOf(points: readonly CutscenePoint[]): CutsceneRect {
	const left = Math.min(...points.map((point) => point.x));
	const top = Math.min(...points.map((point) => point.y));
	const right = Math.max(...points.map((point) => point.x));
	const bottom = Math.max(...points.map((point) => point.y));
	return { left, top, width: right - left, height: bottom - top };
}

function stageFor(
	monitor: CutsceneRect,
	vw: number,
	vh: number
): { x: number; y: number; scale: number } {
	const scale = Math.max(monitor.width / vw, monitor.height / vh);
	const scaledWidth = vw * scale;
	const scaledHeight = vh * scale;
	return {
		scale,
		x: monitor.left + (monitor.width - scaledWidth) / 2,
		y: monitor.top + (monitor.height - scaledHeight) / 2
	};
}

function rectLayout(
	id: CutsceneId,
	mode: CutsceneMode,
	monitor: CutsceneRect,
	vw: number,
	vh: number,
	radius: number,
	zoomMs: number,
	focus = { x: 50, y: 50 }
): CutsceneLayout {
	const stage = stageFor(monitor, vw, vh);
	const localLeft = (monitor.left - stage.x) / stage.scale;
	const localTop = (monitor.top - stage.y) / stage.scale;
	const localWidth = monitor.width / stage.scale;
	const localHeight = monitor.height / stage.scale;

	return {
		id,
		mode,
		viewport: { width: vw, height: vh },
		monitor,
		corners: [
			{ x: monitor.left, y: monitor.top },
			{ x: monitor.left + monitor.width, y: monitor.top },
			{ x: monitor.left + monitor.width, y: monitor.top + monitor.height },
			{ x: monitor.left, y: monitor.top + monitor.height }
		],
		focus,
		stage,
		clip: {
			kind: 'rect',
			top: clamp((localTop / vh) * 100, 0, 100),
			right: clamp(100 - ((localLeft + localWidth) / vw) * 100, 0, 100),
			bottom: clamp(100 - ((localTop + localHeight) / vh) * 100, 0, 100),
			left: clamp((localLeft / vw) * 100, 0, 100),
			radius: clamp(radius / stage.scale, 0, Math.min(localWidth, localHeight) / 2)
		},
		zoomMs
	};
}

function quadLayout(
	id: CutsceneId,
	corners: CutscenePoint[],
	vw: number,
	vh: number,
	zoomMs: number,
	focus = { x: 50, y: 50 }
): CutsceneLayout {
	const monitor = boundsOf(corners);
	const stage = stageFor(monitor, vw, vh);

	return {
		id,
		mode: 'scene',
		viewport: { width: vw, height: vh },
		monitor,
		corners,
		focus,
		stage,
		clip: {
			kind: 'polygon',
			points: corners.map((corner) => ({
				x: ((corner.x - stage.x) / stage.scale / vw) * 100,
				y: ((corner.y - stage.y) / stage.scale / vh) * 100
			}))
		},
		zoomMs
	};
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
export function layoutIcu(viewportWidth: number, viewportHeight: number): CutsceneLayout {
	const vw = Math.max(viewportWidth, 1);
	const vh = Math.max(viewportHeight, 1);
	const mode: CutsceneMode = vw / vh < 1 ? 'stacked' : 'scene';

	let monitor: CutsceneRect;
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

	return rectLayout('icu', mode, monitor, vw, vh, mode === 'stacked' ? 10 : 3, ICU_ZOOM_MS, focus);
}

/** Maps the live game view onto the blank monitor in the winning-son meme. */
export function layoutWinningSon(viewportWidth: number, viewportHeight: number): CutsceneLayout {
	const vw = Math.max(viewportWidth, 1);
	const vh = Math.max(viewportHeight, 1);

	if (vw / vh < 1) {
		const width = Math.min(vw * 0.88, 460);
		const height = width / WINNING_SON_SCREEN_ASPECT;
		const top = Math.max(Math.min(vh * 0.38, vh - height - 132), Math.min(vh * 0.2, 140));
		return rectLayout(
			'winning-son',
			'stacked',
			{ left: (vw - width) / 2, top, width, height },
			vw,
			vh,
			10,
			WINNING_SON_ZOOM_MS
		);
	}

	// `contain`, unlike the ICU crop, keeps dad in the doorway and the son at
	// his desk visible on every landscape aspect.
	const fit = Math.min(vw / WINNING_SON_IMAGE.width, vh / WINNING_SON_IMAGE.height);
	const drawWidth = WINNING_SON_IMAGE.width * fit;
	const drawHeight = WINNING_SON_IMAGE.height * fit;
	const left = (vw - drawWidth) / 2;
	const top = (vh - drawHeight) / 2;
	const corners = WINNING_SON_SCREEN.map((point) => ({
		x: left + point.x * drawWidth,
		y: top + point.y * drawHeight
	}));

	return quadLayout('winning-son', corners, vw, vh, WINNING_SON_ZOOM_MS);
}

/**
 * Drops the live game into the moon of the caveman dream. Portrait screens turn
 * the scene into an art band above a larger cave panel, matching the other
 * stacked cutscenes.
 */
export function layoutOogaBooga(viewportWidth: number, viewportHeight: number): CutsceneLayout {
	const vw = Math.max(viewportWidth, 1);
	const vh = Math.max(viewportHeight, 1);

	if (vw / vh < 1) {
		const width = Math.min(vw * 0.88, 440);
		const height = width / OOGA_BOOGA_PANEL_ASPECT;
		const top = Math.max(Math.min(vh * 0.4, vh - height - 128), Math.min(vh * 0.22, 180));
		return rectLayout(
			'ooga-booga',
			'stacked',
			{ left: (vw - width) / 2, top, width, height },
			vw,
			vh,
			18,
			OOGA_BOOGA_ZOOM_MS
		);
	}

	const cover = Math.max(vw / OOGA_BOOGA_IMAGE.width, vh / OOGA_BOOGA_IMAGE.height);
	const drawWidth = OOGA_BOOGA_IMAGE.width * cover;
	const drawHeight = OOGA_BOOGA_IMAGE.height * cover;
	const focusX = focusAxis(
		drawWidth,
		vw,
		OOGA_BOOGA_MOON.left,
		OOGA_BOOGA_MOON.left + OOGA_BOOGA_MOON.width
	);
	const focusY = focusAxis(
		drawHeight,
		vh,
		OOGA_BOOGA_MOON.top,
		OOGA_BOOGA_MOON.top + OOGA_BOOGA_MOON.height
	);
	const monitor = {
		left: (vw - drawWidth) * focusX + OOGA_BOOGA_MOON.left * drawWidth,
		top: (vh - drawHeight) * focusY + OOGA_BOOGA_MOON.top * drawHeight,
		width: OOGA_BOOGA_MOON.width * drawWidth,
		height: OOGA_BOOGA_MOON.height * drawHeight
	};

	return rectLayout('ooga-booga', 'scene', monitor, vw, vh, monitor.width / 2, OOGA_BOOGA_ZOOM_MS, {
		x: focusX * 100,
		y: focusY * 100
	});
}

/**
 * Frames the live chart as the Politburo's broadcast panel in front of the
 * people's portrait. Portrait screens stack the painting above the panel.
 */
export function layoutOurlana(viewportWidth: number, viewportHeight: number): CutsceneLayout {
	const vw = Math.max(viewportWidth, 1);
	const vh = Math.max(viewportHeight, 1);

	if (vw / vh < 1) {
		const width = Math.min(vw * 0.9, 440);
		const height = width / OURLANA_SCREEN_ASPECT;
		const top = Math.max(Math.min(vh * 0.44, vh - height - 168), Math.min(vh * 0.28, 210));
		return rectLayout(
			'ourlana',
			'stacked',
			{ left: (vw - width) / 2, top, width, height },
			vw,
			vh,
			14,
			OURLANA_ZOOM_MS
		);
	}

	const width = Math.min(vw * 0.44, vh * 0.5 * OURLANA_SCREEN_ASPECT, 640);
	const height = width / OURLANA_SCREEN_ASPECT;
	const bottomMargin = Math.max(Math.min(vh * 0.17, 150), 96);
	const top = Math.max(vh - height - bottomMargin, vh * 0.2);

	return rectLayout(
		'ourlana',
		'scene',
		{ left: (vw - width) / 2, top, width, height },
		vw,
		vh,
		10,
		OURLANA_ZOOM_MS,
		{ x: 50, y: 42 }
	);
}

/**
 * Places the candle chart directly over the tower. The chart height matches the
 * tower's screen height and its centre follows the spire, so the candle tops
 * land on the building's silhouette.
 */
export function layoutDubai(viewportWidth: number, viewportHeight: number): CutsceneLayout {
	const vw = Math.max(viewportWidth, 1);
	const vh = Math.max(viewportHeight, 1);
	const cover = Math.max(vw / BURJ_IMAGE.width, vh / BURJ_IMAGE.height);
	const drawWidth = BURJ_IMAGE.width * cover;
	const drawHeight = BURJ_IMAGE.height * cover;
	const offsetX = (vw - drawWidth) * (BURJ_FOCUS.x / 100);
	const offsetY = BURJ_TOP_INSET;

	const tower = {
		left: offsetX + BURJ_TOWER.left * drawWidth,
		top: offsetY + BURJ_TOWER.top * drawHeight,
		width: BURJ_TOWER.width * drawWidth,
		height: BURJ_TOWER.height * drawHeight
	};

	const width = tower.width + Math.max(10, tower.width * DUBAI_MARGIN_X) * 2;
	const height = tower.height + Math.max(12, tower.height * DUBAI_MARGIN_Y);
	const left = clamp(tower.left + tower.width / 2 - width / 2, 4, vw - width - 4);
	const top = clamp(tower.top - (height - tower.height), 0, vh - height - 4);

	return rectLayout('dubai', 'scene', { left, top, width, height }, vw, vh, 0, DUBAI_ZOOM_MS, {
		x: BURJ_FOCUS.x,
		y: BURJ_FOCUS.y
	});
}

/** Places the live game on the cursed laptop that the ghost crawls out of. */
export function layoutGhostTv(viewportWidth: number, viewportHeight: number): CutsceneLayout {
	const vw = Math.max(viewportWidth, 1);
	const vh = Math.max(viewportHeight, 1);
	const portrait = vw / vh < 1;
	const width = Math.min(portrait ? vw * 0.86 : vw * 0.44, portrait ? 420 : 620);
	const height = width * 0.625;
	const preferredTop = vh * (portrait ? 0.34 : 0.24);
	const top = Math.max(12, Math.min(preferredTop, vh - height - 100));

	return rectLayout(
		'ghost-tv',
		'scene',
		{ left: (vw - width) / 2, top, width, height },
		vw,
		vh,
		8,
		GHOST_TV_ZOOM_MS
	);
}

const definitions: Record<CutsceneId, CutsceneDefinition> = {
	icu: {
		id: 'icu',
		image: ICU_IMAGE.src,
		triggerDelayMs: CUTSCENE_TRIGGER_DELAY_MS,
		crackMs: 0,
		zoomMs: ICU_ZOOM_MS,
		holdMs: ICU_HOLD_MS,
		exitMs: ICU_EXIT_MS,
		sound: 'icu-scream',
		soundAt: 'trigger',
		soundDelayMs: 0,
		layout: layoutIcu
	},
	'winning-son': {
		id: 'winning-son',
		image: WINNING_SON_IMAGE.src,
		triggerDelayMs: CUTSCENE_TRIGGER_DELAY_MS,
		crackMs: 0,
		zoomMs: WINNING_SON_ZOOM_MS,
		holdMs: WINNING_SON_HOLD_MS,
		exitMs: WINNING_SON_EXIT_MS,
		sound: 'lose-rage',
		soundAt: 'trigger',
		soundDelayMs: 0,
		layout: layoutWinningSon
	},
	'ghost-tv': {
		id: 'ghost-tv',
		image: GHOST_TV_IMAGE.src,
		triggerDelayMs: GHOST_TV_TRIGGER_DELAY_MS,
		crackMs: GHOST_TV_CRACK_MS,
		zoomMs: GHOST_TV_ZOOM_MS,
		holdMs: GHOST_TV_HOLD_MS,
		exitMs: GHOST_TV_EXIT_MS,
		sound: 'horror-scream',
		soundAt: 'reveal',
		soundDelayMs: GHOST_TV_SCREAM_DELAY_MS,
		layout: layoutGhostTv
	},
	'ooga-booga': {
		id: 'ooga-booga',
		image: OOGA_BOOGA_IMAGE.src,
		triggerDelayMs: OOGA_BOOGA_TRIGGER_DELAY_MS,
		crackMs: 0,
		zoomMs: OOGA_BOOGA_ZOOM_MS,
		holdMs: OOGA_BOOGA_HOLD_MS,
		exitMs: OOGA_BOOGA_EXIT_MS,
		sound: 'ooga-booga',
		soundAt: 'trigger',
		soundDelayMs: 0,
		layout: layoutOogaBooga
	},
	ourlana: {
		id: 'ourlana',
		image: OURLANA_IMAGE.src,
		triggerDelayMs: OURLANA_TRIGGER_DELAY_MS,
		crackMs: 0,
		zoomMs: OURLANA_ZOOM_MS,
		holdMs: OURLANA_HOLD_MS,
		exitMs: OURLANA_EXIT_MS,
		sound: 'ourlana-anthem',
		soundAt: 'trigger',
		soundDelayMs: 0,
		layout: layoutOurlana
	},
	dubai: {
		id: 'dubai',
		image: BURJ_IMAGE.src,
		triggerDelayMs: DUBAI_TRIGGER_DELAY_MS,
		crackMs: 0,
		zoomMs: DUBAI_ZOOM_MS,
		holdMs: DUBAI_HOLD_MS,
		exitMs: DUBAI_EXIT_MS,
		sound: 'habibi-come-to-dubai',
		soundAt: 'reveal',
		soundDelayMs: 0,
		layout: layoutDubai
	}
};

export const CUTSCENES = definitions;
export const CUTSCENE_IDS = Object.keys(definitions) as CutsceneId[];

export type CutsceneFlags = Partial<Record<CutsceneId, boolean>>;

/** Scenes are enabled unless explicitly switched off. */
export function enabledCutsceneIds(flags: CutsceneFlags): CutsceneId[] {
	return CUTSCENE_IDS.filter((id) => flags[id] !== false);
}

export function layoutCutscene(
	id: CutsceneId,
	viewportWidth: number,
	viewportHeight: number
): CutsceneLayout {
	return CUTSCENES[id].layout(viewportWidth, viewportHeight);
}

/** CSS `clip-path` for the transformed game view. */
export function toClipPath(clip: CutsceneClip): string {
	if (clip.kind === 'rect') {
		return `inset(${clip.top.toFixed(3)}% ${clip.right.toFixed(3)}% ${clip.bottom.toFixed(
			3
		)}% ${clip.left.toFixed(3)}% round ${clip.radius.toFixed(2)}px)`;
	}
	return `polygon(${clip.points
		.map((point) => `${point.x.toFixed(3)}% ${point.y.toFixed(3)}%`)
		.join(', ')})`;
}

/** CSS `clip-path` for overlays drawn directly in viewport coordinates. */
export function toViewportPolygon(layout: CutsceneLayout): string {
	return `polygon(${layout.corners
		.map(
			(corner) =>
				`${((corner.x / layout.viewport.width) * 100).toFixed(3)}% ${(
					(corner.y / layout.viewport.height) *
					100
				).toFixed(3)}%`
		)
		.join(', ')})`;
}
