import { createCanvas, type Image, type SKRSContext2D } from '@napi-rs/canvas';

import { formatLamports } from '#lib/og/links';
import { ogAssets, registerOgFonts } from './assets';

export interface OgRenderInput {
	kind: 'normal' | 'invite' | 'gift';
	name: string;
	avatar: Image | null;
	amountLamports: string | null;
}

interface Palette {
	primary: string;
	secondary: string;
	accent: string;
}

const WIDTH = 1200;
const HEIGHT = 630;

const PALETTE: Palette = {
	primary: '#3dffc0',
	secondary: '#22e8ff',
	accent: '#a45cff'
};

interface FaceSpec {
	face: keyof typeof ogAssets.faces;
	x: number;
	y: number;
	size: number;
	rotation: number;
	alpha?: number;
}

const FACE_RING: FaceSpec[] = [
	{ face: 'pepe', x: 165, y: 215, size: 150, rotation: -0.18 },
	{ face: 'soy', x: 325, y: 150, size: 115, rotation: 0.12 },
	{ face: 'wojak', x: 475, y: 108, size: 96, rotation: -0.08 },
	{ face: 'smirk', x: 738, y: 100, size: 106, rotation: 0.15 },
	{ face: 'boomer', x: 905, y: 150, size: 134, rotation: -0.12 },
	{ face: 'coomer', x: 1058, y: 240, size: 120, rotation: 0.1 },
	{ face: 'bogdanoff', x: 105, y: 345, size: 126, rotation: 0.14 },
	{ face: 'cope', x: 1065, y: 350, size: 132, rotation: -0.16 },
	{ face: 'cry', x: 292, y: 348, size: 108, rotation: -0.1 },
	{ face: 'doomer', x: 905, y: 346, size: 116, rotation: 0.12 }
];

function clampName(name: string): string {
	const trimmed = name.trim().replace(/\s+/g, ' ') || 'ROLLCAT';
	return trimmed.length > 28 ? `${trimmed.slice(0, 27)}...` : trimmed;
}

const pct = (value: string, alpha: number): string => {
	const hex = value.replace('#', '');
	const number = Number.parseInt(hex, 16);
	const r = (number >> 16) & 255;
	const g = (number >> 8) & 255;
	const b = number & 255;
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

function setFont(
	ctx: SKRSContext2D,
	size: number,
	weight: number,
	family: 'Orbitron' | 'Inter',
	letterSpacing = 0
): void {
	ctx.font = `${weight} ${size}px ${family}`;
	ctx.fontVariationSettings = `"wght" ${weight}`;
	ctx.letterSpacing = `${letterSpacing}px`;
}

function fitFontSize(
	ctx: SKRSContext2D,
	text: string,
	maxWidth: number,
	start: number,
	min: number,
	weight: number,
	family: 'Orbitron' | 'Inter',
	letterSpacing = 0
): number {
	let size = start;
	while (size > min) {
		setFont(ctx, size, weight, family, letterSpacing);
		if (ctx.measureText(text).width <= maxWidth) return size;
		size -= 2;
	}
	setFont(ctx, min, weight, family, letterSpacing);
	return min;
}

function drawFittedText(
	ctx: SKRSContext2D,
	text: string,
	x: number,
	y: number,
	maxWidth: number,
	start: number,
	min: number,
	weight: number,
	family: 'Orbitron' | 'Inter',
	color: string,
	letterSpacing = 0,
	align: CanvasTextAlign = 'left'
): void {
	const size = fitFontSize(ctx, text, maxWidth, start, min, weight, family, letterSpacing);
	setFont(ctx, size, weight, family, letterSpacing);
	ctx.fillStyle = color;
	ctx.textAlign = align;
	ctx.textBaseline = 'alphabetic';
	ctx.fillText(text, x, y);
	ctx.textAlign = 'left';
}

function roundRect(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	width: number,
	height: number,
	radius: number
): void {
	ctx.beginPath();
	ctx.roundRect(x, y, width, height, radius);
}

function paintBackground(ctx: SKRSContext2D, palette: Palette): void {
	ctx.fillStyle = '#05030c';
	ctx.fillRect(0, 0, WIDTH, HEIGHT);

	const glow = (x: number, y: number, radius: number, color: string, alpha: number): void => {
		const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
		gradient.addColorStop(0, pct(color, alpha));
		gradient.addColorStop(1, pct(color, 0));
		ctx.fillStyle = gradient;
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
	};

	glow(1000, 100, 440, palette.accent, 0.24);
	glow(140, 560, 480, palette.primary, 0.16);
	glow(610, 330, 390, palette.secondary, 0.1);

	ctx.save();
	ctx.strokeStyle = pct(palette.secondary, 0.075);
	ctx.lineWidth = 1;
	for (let x = 0; x <= WIDTH; x += 64) {
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, HEIGHT);
		ctx.stroke();
	}
	for (let y = 0; y <= HEIGHT; y += 64) {
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.lineTo(WIDTH, y);
		ctx.stroke();
	}
	ctx.restore();

	ctx.save();
	ctx.globalAlpha = 0.045;
	ctx.fillStyle = '#ffffff';
	for (let y = 0; y < HEIGHT; y += 4) {
		ctx.fillRect(0, y, WIDTH, 1);
	}
	ctx.restore();

	ctx.save();
	ctx.strokeStyle = pct(palette.accent, 0.1);
	ctx.lineWidth = 2;
	for (let offset = -HEIGHT; offset < WIDTH + HEIGHT; offset += 170) {
		ctx.beginPath();
		ctx.moveTo(offset, HEIGHT);
		ctx.lineTo(offset + HEIGHT, 0);
		ctx.stroke();
	}
	ctx.restore();

	const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 140, WIDTH / 2, HEIGHT / 2, 720);
	vignette.addColorStop(0, 'rgba(5, 3, 12, 0)');
	vignette.addColorStop(1, 'rgba(5, 3, 12, 0.82)');
	ctx.fillStyle = vignette;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawCover(
	ctx: SKRSContext2D,
	image: Image,
	x: number,
	y: number,
	width: number,
	height: number
): void {
	const scale = Math.max(width / image.width, height / image.height);
	const drawWidth = image.width * scale;
	const drawHeight = image.height * scale;
	ctx.drawImage(
		image,
		x + (width - drawWidth) / 2,
		y + (height - drawHeight) / 2,
		drawWidth,
		drawHeight
	);
}

function drawContain(
	ctx: SKRSContext2D,
	image: Image,
	x: number,
	y: number,
	width: number,
	height: number
): { x: number; y: number; width: number; height: number } {
	const scale = Math.min(width / image.width, height / image.height);
	const drawWidth = image.width * scale;
	const drawHeight = image.height * scale;
	const rect = {
		x: x + (width - drawWidth) / 2,
		y: y + (height - drawHeight) / 2,
		width: drawWidth,
		height: drawHeight
	};
	ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height);
	return rect;
}

async function drawBrand(ctx: SKRSContext2D, palette: Palette): Promise<void> {
	ctx.save();
	ctx.shadowColor = pct(palette.primary, 0.45);
	ctx.shadowBlur = 26;
	roundRect(ctx, 54, 38, 72, 72, 18);
	ctx.fillStyle = '#0b0718';
	ctx.fill();
	ctx.restore();

	const brand = await ogAssets.brand;
	ctx.save();
	roundRect(ctx, 54, 38, 72, 72, 18);
	ctx.clip();
	drawCover(ctx, brand, 54, 38, 72, 72);
	ctx.restore();

	ctx.save();
	setFont(ctx, 34, 800, 'Orbitron', 4);
	ctx.fillStyle = '#f2f4ff';
	ctx.fillText('ROLL', 146, 90);
	const rollWidth = ctx.measureText('ROLL').width;
	ctx.fillStyle = palette.primary;
	ctx.fillText('CAT', 146 + rollWidth + 10, 90);
	ctx.restore();
}

function drawCta(
	ctx: SKRSContext2D,
	palette: Palette,
	x: number,
	y: number,
	label = 'PLAY NOW'
): void {
	const width = 256;
	const height = 68;
	ctx.save();
	ctx.shadowColor = pct(palette.primary, 0.55);
	ctx.shadowBlur = 34;
	const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
	gradient.addColorStop(0, palette.primary);
	gradient.addColorStop(1, palette.secondary);
	roundRect(ctx, x, y, width, height, 16);
	ctx.fillStyle = gradient;
	ctx.fill();
	ctx.restore();

	roundRect(ctx, x, y, width, height, 16);
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
	ctx.lineWidth = 1.5;
	ctx.stroke();

	setFont(ctx, 22, 800, 'Orbitron', 2);
	ctx.fillStyle = '#05030c';
	ctx.fillText(label, x + 27, y + 44);

	ctx.save();
	ctx.strokeStyle = '#05030c';
	ctx.lineWidth = 3;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	ctx.beginPath();
	ctx.moveTo(x + width - 48, y + 25);
	ctx.lineTo(x + width - 34, y + 34);
	ctx.lineTo(x + width - 48, y + 43);
	ctx.stroke();
	ctx.restore();
}

function drawAvatar(
	ctx: SKRSContext2D,
	avatar: Image | null,
	name: string,
	cx: number,
	cy: number,
	size: number,
	palette: Palette
): void {
	ctx.save();
	ctx.shadowColor = pct(palette.primary, 0.45);
	ctx.shadowBlur = 24;
	ctx.beginPath();
	ctx.arc(cx, cy, size / 2 + 4, 0, Math.PI * 2);
	ctx.fillStyle = '#0b0718';
	ctx.fill();
	ctx.restore();

	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
	ctx.clip();
	if (avatar) {
		drawCover(ctx, avatar, cx - size / 2, cy - size / 2, size, size);
	} else {
		const gradient = ctx.createLinearGradient(
			cx - size / 2,
			cy - size / 2,
			cx + size / 2,
			cy + size / 2
		);
		gradient.addColorStop(0, palette.primary);
		gradient.addColorStop(1, palette.accent);
		ctx.fillStyle = gradient;
		ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
		setFont(ctx, size * 0.44, 800, 'Orbitron', 0);
		ctx.fillStyle = '#05030c';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText((name.trim()[0] ?? 'R').toUpperCase(), cx, cy + 2);
		ctx.textAlign = 'left';
		ctx.textBaseline = 'alphabetic';
	}
	ctx.restore();

	ctx.beginPath();
	ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
	ctx.strokeStyle = pct(palette.primary, 0.85);
	ctx.lineWidth = 3;
	ctx.stroke();
}

function drawCatHalo(
	ctx: SKRSContext2D,
	cat: Image,
	x: number,
	y: number,
	size: number,
	palette: Palette
): void {
	const cx = x + size / 2;
	const cy = y + size / 2;
	const glow = ctx.createRadialGradient(cx, cy, size * 0.15, cx, cy, size * 0.68);
	glow.addColorStop(0, pct(palette.primary, 0.32));
	glow.addColorStop(0.55, pct(palette.secondary, 0.12));
	glow.addColorStop(1, pct(palette.secondary, 0));
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(cx, cy, size * 0.68, 0, Math.PI * 2);
	ctx.fill();

	ctx.beginPath();
	ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
	ctx.strokeStyle = pct(palette.primary, 0.3);
	ctx.lineWidth = 2;
	ctx.stroke();

	drawContain(ctx, cat, x + size * 0.08, y + size * 0.08, size * 0.84, size * 0.84);
}

function drawFace(ctx: SKRSContext2D, image: Image, spec: FaceSpec, palette: Palette): void {
	ctx.save();
	ctx.translate(spec.x, spec.y);
	ctx.rotate(spec.rotation);
	ctx.globalAlpha = spec.alpha ?? 1;
	ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
	ctx.shadowBlur = 22;
	ctx.shadowOffsetY = 10;
	drawContain(ctx, image, -spec.size / 2, -spec.size / 2, spec.size, spec.size);
	ctx.restore();

	ctx.save();
	ctx.globalAlpha = 0.2;
	ctx.strokeStyle = pct(palette.secondary, 0.35);
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.arc(spec.x, spec.y, spec.size * 0.38, 0, Math.PI * 2);
	ctx.stroke();
	ctx.restore();
}

async function drawNormal(ctx: SKRSContext2D, palette: Palette): Promise<void> {
	await drawBrand(ctx, palette);

	await Promise.all(
		FACE_RING.map(async (spec) => {
			const image = await ogAssets.faces[spec.face];
			drawFace(ctx, image, spec, palette);
		})
	);

	drawCatHalo(ctx, await ogAssets.cat, 449, 96, 286, palette);

	setFont(ctx, 15, 700, 'Inter', 3);
	ctx.fillStyle = pct(palette.primary, 0.9);
	ctx.fillText('ROLL WITH THE CAT', 360, 470);

	drawFittedText(
		ctx,
		'CALL THE NEXT 5 SECONDS',
		360,
		540,
		780,
		58,
		34,
		900,
		'Orbitron',
		'#f2f4ff',
		1
	);

	setFont(ctx, 18, 600, 'Inter', 1.5);
	ctx.fillStyle = '#aeb3d0';
	ctx.fillText('SOL GOES UP OR DOWN  ·  2X IF YOU CALL IT', 360, 586);

	drawCta(ctx, palette, 64, 500);
}

async function drawSolCoin(
	ctx: SKRSContext2D,
	palette: Palette,
	cx: number,
	cy: number,
	radius: number
): Promise<void> {
	const icon = await ogAssets.solana;

	ctx.save();
	ctx.shadowColor = pct(palette.primary, 0.55);
	ctx.shadowBlur = 42;
	const fill = ctx.createRadialGradient(
		cx - radius * 0.3,
		cy - radius * 0.35,
		radius * 0.1,
		cx,
		cy,
		radius
	);
	fill.addColorStop(0, '#1d1532');
	fill.addColorStop(1, '#0b0718');
	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.restore();

	const ring = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
	ring.addColorStop(0, '#9945ff');
	ring.addColorStop(1, '#14f195');
	ctx.beginPath();
	ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
	ctx.strokeStyle = ring;
	ctx.lineWidth = 4;
	ctx.stroke();

	ctx.beginPath();
	ctx.arc(cx, cy, radius - 11, 0, Math.PI * 2);
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
	ctx.lineWidth = 1;
	ctx.stroke();

	const iconSize = radius * 1.3;
	drawContain(ctx, icon, cx - iconSize / 2, cy - iconSize / 2, iconSize, iconSize);
}

function drawSparkles(
	ctx: SKRSContext2D,
	cx: number,
	cy: number,
	radius: number,
	palette: Palette
): void {
	const sparks = [
		{ angle: -2.2, distance: radius * 1.35, size: 9 },
		{ angle: -1.35, distance: radius * 1.55, size: 6 },
		{ angle: 0.7, distance: radius * 1.45, size: 7 },
		{ angle: 1.9, distance: radius * 1.3, size: 5 }
	];
	ctx.save();
	ctx.fillStyle = pct(palette.primary, 0.9);
	for (const spark of sparks) {
		const x = cx + Math.cos(spark.angle) * spark.distance;
		const y = cy + Math.sin(spark.angle) * spark.distance;
		ctx.beginPath();
		ctx.moveTo(x, y - spark.size);
		ctx.lineTo(x + spark.size * 0.32, y);
		ctx.lineTo(x, y + spark.size);
		ctx.lineTo(x - spark.size * 0.32, y);
		ctx.closePath();
		ctx.fill();
	}
	ctx.restore();
}

function drawCatBadge(
	ctx: SKRSContext2D,
	cat: Image,
	palette: Palette,
	cx: number,
	cy: number,
	radius: number
): void {
	ctx.save();
	ctx.shadowColor = pct(palette.primary, 0.65);
	ctx.shadowBlur = 38;
	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.fillStyle = '#0b0718';
	ctx.fill();
	ctx.restore();

	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, radius - 5, 0, Math.PI * 2);
	ctx.clip();
	drawContain(ctx, cat, cx - radius * 0.82, cy - radius * 0.82, radius * 1.64, radius * 1.64);
	ctx.restore();

	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.strokeStyle = pct(palette.primary, 0.95);
	ctx.lineWidth = 4;
	ctx.stroke();

	ctx.beginPath();
	ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
	ctx.strokeStyle = pct(palette.secondary, 0.3);
	ctx.lineWidth = 1.5;
	ctx.stroke();
}

async function drawGiftObject(
	ctx: SKRSContext2D,
	input: OgRenderInput,
	palette: Palette,
	cx: number,
	cy: number
): Promise<void> {
	const radius = 66;
	drawSparkles(ctx, cx, cy - 6, radius, palette);
	await drawSolCoin(ctx, palette, cx, cy, radius);
	if (input.amountLamports) {
		const label = `${formatLamports(input.amountLamports)} SOL`;
		setFont(ctx, 17, 700, 'Inter', 1);
		const width = ctx.measureText(label).width + 30;
		roundRect(ctx, cx - width / 2, cy + radius + 18, width, 36, 18);
		ctx.fillStyle = 'rgba(8, 5, 18, 0.9)';
		ctx.fill();
		ctx.strokeStyle = pct(palette.primary, 0.5);
		ctx.lineWidth = 1.5;
		ctx.stroke();
		ctx.fillStyle = '#f2f4ff';
		ctx.textAlign = 'center';
		ctx.fillText(label, cx, cy + radius + 42);
		ctx.textAlign = 'left';
	}
}

async function drawInviteScene(
	ctx: SKRSContext2D,
	input: OgRenderInput,
	palette: Palette
): Promise<void> {
	await drawBrand(ctx, palette);

	const composition = { x: 682, y: 26, width: 480, height: 602 };
	const doge = await ogAssets.doge;
	ctx.save();
	ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
	ctx.shadowBlur = 34;
	ctx.shadowOffsetY = 16;
	drawContain(ctx, doge, composition.x, composition.y, composition.width, composition.height);
	ctx.restore();

	const scale = Math.min(composition.width / doge.width, composition.height / doge.height);
	const drawn = {
		x: composition.x + (composition.width - doge.width * scale) / 2,
		y: composition.y + (composition.height - doge.height * scale) / 2,
		width: doge.width * scale,
		height: doge.height * scale
	};
	const hand = {
		x: drawn.x + drawn.width * 0.28,
		y: drawn.y + drawn.height * 0.7
	};

	if (input.kind === 'invite') {
		const cat = await ogAssets.cat;
		drawSparkles(ctx, hand.x, hand.y - 6, 66, palette);
		drawCatBadge(ctx, cat, palette, hand.x, hand.y, 66);
	} else {
		await drawGiftObject(ctx, input, palette, hand.x, hand.y);
	}

	setFont(ctx, 26, 800, 'Orbitron', 4);
	ctx.fillStyle = pct(palette.primary, 0.95);
	ctx.fillText('HEY KING,', 64, 152);

	drawFittedText(ctx, 'YOU DROPPED', 64, 232, 540, 65, 40, 900, 'Orbitron', '#f2f4ff', 1);
	drawFittedText(ctx, 'THIS', 64, 302, 540, 65, 40, 900, 'Orbitron', '#f2f4ff', 1);

	const displayName = clampName(input.name).toUpperCase();
	const suffix = input.kind === 'gift' ? ' sent you a gift' : ' invited you';
	const avatarSize = 86;
	const avatarCy = 392;
	const avatarCx = 64 + avatarSize / 2;
	drawAvatar(ctx, input.avatar, displayName, avatarCx, avatarCy, avatarSize, palette);

	const textX = 64 + avatarSize + 22;
	const baseSize = fitFontSize(ctx, `${displayName}${suffix}`, 640 - textX, 30, 16, 700, 'Inter');
	const baseline = avatarCy + baseSize * 0.36;

	setFont(ctx, baseSize, 800, 'Inter', 0.4);
	ctx.fillStyle = '#f2f4ff';
	ctx.fillText(displayName, textX, baseline);
	const nameWidth = ctx.measureText(displayName).width;

	setFont(ctx, Math.max(15, baseSize * 0.78), 500, 'Inter', 0);
	ctx.fillStyle = '#aeb3d0';
	ctx.fillText(suffix, textX + nameWidth + 4, baseline);

	drawCta(ctx, palette, 64, 500);
}

export async function renderOgImage(input: OgRenderInput): Promise<Buffer> {
	registerOgFonts();
	const palette = PALETTE;
	const canvas = createCanvas(WIDTH, HEIGHT);
	const ctx = canvas.getContext('2d');

	ctx.textBaseline = 'alphabetic';
	ctx.textAlign = 'left';
	paintBackground(ctx, palette);

	if (input.kind === 'normal') {
		await drawNormal(ctx, palette);
	} else {
		await drawInviteScene(ctx, input, palette);
	}

	return canvas.toBuffer('image/png');
}
