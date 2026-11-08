/**
 * Builds the static art, icons and audio used by the game from the raw asset
 * folders next door. Run with: npm run assets (or `node scripts/build-assets.mjs cat`
 * to rebuild a single group: faces, sounds, cat, art).
 *
 * Sources (override with ASSET_DIR / SOUND_DIR):
 *   ../upupgo-gallery  -> faces, spinning cat, background art (legacy folder name)
 *   ../upupgo-sounds   -> music + stingers (legacy folder name)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ffmpegPath from 'ffmpeg-static';
import { chromium } from 'playwright';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetDir = process.env.ASSET_DIR ?? path.resolve(root, '../../upupgo-gallery');
const soundDir = process.env.SOUND_DIR ?? path.resolve(root, '../../upupgo-sounds');

const staticDir = path.join(root, 'static');
const facesDir = path.join(staticDir, 'faces');
const iconsDir = path.join(staticDir, 'icons');
const audioDir = path.join(staticDir, 'audio');
const catDir = path.join(staticDir, 'cat');

/**
 * The cat is shot on a key green background. Key it out, despill the edges and
 * crop to a square that keeps the full rotation inside the circular pad.
 *
 * The source loop idles on the standing pose for its first (and last) ~24
 * frames; trimming those means the spin starts the moment a round begins.
 */
const catSource = {
	src: 'spinning-cat.gif',
	startFrame: 24,
	cacheKey: 0x00fd00,
	similarity: 0.15,
	blend: 0.03,
	crop: { size: 430, x: 34, y: 50 },
	size: 320,
	quality: 70
};

const catIdlePath = path.join(catDir, 'cat-idle.webp');
const catLogoData = () => (existsSync(catIdlePath) ? fileToDataUri(catIdlePath, 'image/webp') : '');

/**
 * Roll Inu's mark is the spinning cat, framed like a coin. The first frame is
 * embedded so the generated SVG/favicon stays self-contained wherever it is
 * used as an image.
 */
const logoMark = (size = 512) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
	<defs>
		<linearGradient id="neon" x1="0" y1="1" x2="1" y2="0">
			<stop offset="0" stop-color="#ff2e88"/>
			<stop offset=".48" stop-color="#a45cff"/>
			<stop offset="1" stop-color="#22e8ff"/>
		</linearGradient>
		<radialGradient id="halo" cx=".5" cy=".5" r=".5">
			<stop offset="0" stop-color="#22e8ff" stop-opacity=".32"/>
			<stop offset=".65" stop-color="#8a5cff" stop-opacity=".12"/>
			<stop offset="1" stop-color="#8a5cff" stop-opacity="0"/>
		</radialGradient>
		<clipPath id="cat"><circle cx="256" cy="256" r="188"/></clipPath>
	</defs>
	<circle cx="256" cy="256" r="248" fill="#06030f"/>
	<circle cx="256" cy="256" r="240" fill="url(#halo)"/>
	<circle cx="256" cy="256" r="228" fill="none" stroke="#22e8ff" stroke-opacity=".55" stroke-width="5" stroke-dasharray="7 20"/>
	<circle cx="256" cy="256" r="208" fill="none" stroke="url(#neon)" stroke-opacity=".78" stroke-width="10"/>
	<circle cx="256" cy="256" r="196" fill="#0a0616"/>
	<image href="${catLogoData()}" x="52" y="52" width="408" height="408" clip-path="url(#cat)" preserveAspectRatio="xMidYMid slice"/>
	<circle cx="256" cy="256" r="188" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="4"/>
</svg>`;

const faces = [
	{
		out: 'flat/face-smirk.webp',
		src: 'Pngimg.com_-_wojak_PNG109603.webp',
		centre: { x: 270, y: 235 },
		size: 560,
		bg: 'none',
		flip: true,
		whiteBg: true
	},
	{
		out: 'win/face-win-coomer.webp',
		src: 'Coomer.webp',
		centre: { x: 500, y: 430 },
		size: 790,
		bg: 'flat',
		bodyBox: { left: 150, top: 740, right: 850, bottom: 832 },
		whiteBg: true
	},
	{
		out: 'win/face-win-boomer.webp',
		src: 'Boomer_Wojak.webp',
		centre: { x: 242, y: 135 },
		size: 340,
		bg: 'flat',
		flip: true,
		fillBox: { left: 95, top: 0, right: 385, bottom: 305 },
		whiteBg: true
	},
	{
		out: 'win/face-win-soy.webp',
		src: 'soyjack.png',
		centre: { x: 300, y: 355 },
		size: 640,
		bg: 'flat',
		fillBox: { left: 35, top: 70, right: 575, bottom: 655 },
		bodyBox: { left: 0, top: 550, right: 600, bottom: 675 },
		whiteBg: true
	},
	{
		out: 'lose/face-lose-cry.webp',
		src: 'Crying_wojak.webp',
		centre: { x: 366, y: 320 },
		size: 620,
		bg: 'flat',
		flip: true,
		fillBox: { left: 90, top: 15, right: 640, bottom: 665 },
		whiteBg: true
	},
	{
		out: 'lose/face-lose-doomer.webp',
		src: 'Doomer.webp',
		centre: { x: 274, y: 213 },
		size: 427,
		bg: 'none',
		flip: true,
		whiteBg: true
	},
	{
		out: 'lose/face-lose-bogdanoff.webp',
		src: 'bogdanoff-call.jpg',
		centre: { x: 410, y: 354 },
		size: 620,
		bg: 'none'
	},
	{
		out: 'lose/face-lose-rage.webp',
		src: 'PngItem_2964915.webp',
		centre: { x: 320, y: 395 },
		size: 580,
		bg: 'none',
		flip: true,
		whiteBg: true
	},
	{
		out: 'lose/face-lose-cope.webp',
		src: 'I_hug_that_feel.webp',
		centre: { x: 300, y: 260 },
		size: 400,
		bg: 'none',
		whiteBg: true
	},
	{
		out: 'flat/face-flat-wojak.webp',
		src: 'flatline/3573_5c55a9d50b1bcbde.png',
		centre: { x: 645, y: 370 },
		size: 740,
		bg: 'none',
		flip: true,
		whiteBg: true
	},
	{
		out: 'flat/face-flat-soy.webp',
		src: 'flatline/4342_d970892726f543ea.png',
		centre: { x: 410, y: 405 },
		size: 860,
		bg: 'flat',
		fillBox: { left: 90, top: 5, right: 735, bottom: 805 },
		bodyBox: { left: 0, top: 580, right: 775, bottom: 835 },
		whiteBg: true
	},
	{
		out: 'flat/face-flat-pepe.webp',
		src: 'flatline/pepe-sweating.webp',
		centre: { x: 200, y: 210 },
		size: 480,
		bg: 'flat',
		flip: true,
		whiteBg: true
	}
];

const sounds = [
	{
		out: 'music.ogg',
		src: 'Graf - Money [MWCmusic Exclusive]-1827452696.mp3',
		bitrate: '64k',
		channels: 2,
		// The track opens with ~2.75s of near-silent pad; skip it so the loop
		// starts on the first hit.
		trim: 2.75
	},
	{ out: 'win.ogg', src: 'oohhhhhh-get-roasted.mp3', bitrate: '64k', channels: 1 },
	{ out: 'lose.ogg', src: 'sad-violin.mp3', bitrate: '48k', channels: 1 },
	{ out: 'lose-rage.ogg', src: 'fahhhhhhhhhhhhhh.mp3', bitrate: '48k', channels: 1 }
];

const fileToDataUri = (file, mime) =>
	existsSync(file) ? `data:${mime};base64,${readFileSync(file).toString('base64')}` : '';

const isBackgroundPixel = (r, g, b, a) => {
	if (a < 16) return true;
	const min = Math.min(r, g, b);
	const max = Math.max(r, g, b);
	return max - min <= 28 && min >= 170;
};

/**
 * Finds the bright, neutral background connected to the crop border. This
 * removes white paper and the fake checkerboard baked into some webp files
 * without touching white pixels enclosed by ink.
 */
function backgroundMask(data, width, height) {
	const bg = new Uint8Array(width * height);
	const queue = new Int32Array(width * height);
	let head = 0;
	let tail = 0;

	const isBackground = (i) =>
		isBackgroundPixel(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]);

	const push = (i) => {
		if (!bg[i] && isBackground(i)) {
			bg[i] = 1;
			queue[tail++] = i;
		}
	};

	for (let x = 0; x < width; x += 1) {
		push(x);
		push((height - 1) * width + x);
	}
	for (let y = 0; y < height; y += 1) {
		push(y * width);
		push(y * width + width - 1);
	}

	while (head < tail) {
		const i = queue[head++];
		const x = i % width;
		const y = (i - x) / width;
		if (x > 0) push(i - 1);
		if (x < width - 1) push(i + 1);
		if (y > 0) push(i - width);
		if (y < height - 1) push(i + width);
	}

	return bg;
}

/**
 * Line-art faces share the background's white, so a plain key leaves the face
 * hollow. Flood the white from seeds in the head and then fill enclosed white
 * pockets (glasses lenses, etc.), all clipped to a tight head box.
 */
function fillFace(data, width, height, box) {
	const left = Math.max(0, Math.floor(box.left));
	const right = Math.min(width - 1, Math.ceil(box.right));
	const top = Math.max(0, Math.floor(box.top));
	const bottom = Math.min(height - 1, Math.ceil(box.bottom));
	if (right - left < 2 || bottom - top < 2) return;

	const bgLike = new Uint8Array(width * height);
	for (let y = top; y <= bottom; y += 1) {
		for (let x = left; x <= right; x += 1) {
			const p = (y * width + x) * 4;
			if (isBackgroundPixel(data[p], data[p + 1], data[p + 2], data[p + 3])) {
				bgLike[y * width + x] = 1;
			}
		}
	}

	const queue = new Int32Array(width * height);
	const boxIn = (x, y) => x >= left && x <= right && y >= top && y <= bottom;

	const flood = (start) => {
		const reached = new Uint8Array(width * height);
		let head = 0;
		let tail = 0;
		const push = (i) => {
			if (!reached[i] && bgLike[i]) {
				reached[i] = 1;
				queue[tail++] = i;
			}
		};
		push(start);
		while (head < tail) {
			const i = queue[head++];
			const x = i % width;
			const y = (i - x) / width;
			if (x > left) push(i - 1);
			if (x < right) push(i + 1);
			if (y > top) push(i - width);
			if (y < bottom) push(i + width);
		}
		return reached;
	};

	const paint = (mark) => {
		for (let y = top; y <= bottom; y += 1) {
			for (let x = left; x <= right; x += 1) {
				const i = y * width + x;
				if (!mark[i]) continue;
				const p = i * 4;
				data[p] = 255;
				data[p + 1] = 255;
				data[p + 2] = 255;
				data[p + 3] = 255;
			}
		}
	};

	// Forehead, face centre, and chin: glasses and hair lines can split the
	// white into several regions, so seed each one.
	const seeds = [
		[Math.round((left + right) / 2), Math.round(top + (bottom - top) * 0.3)],
		[Math.round((left + right) / 2), Math.round((top + bottom) / 2)],
		[Math.round((left + right) / 2), Math.round(top + (bottom - top) * 0.7)]
	];
	const filled = new Uint8Array(width * height);
	for (const [sx, sy] of seeds) {
		let seed = -1;
		for (let radius = 0; radius < 40 && seed === -1; radius += 1) {
			for (let dy = -radius; dy <= radius && seed === -1; dy += 1) {
				for (let dx = -radius; dx <= radius; dx += 1) {
					const x = sx + dx;
					const y = sy + dy;
					if (!boxIn(x, y)) continue;
					const i = y * width + x;
					if (bgLike[i]) {
						seed = i;
						break;
					}
				}
			}
		}
		if (seed === -1) continue;
		const region = flood(seed);
		for (let i = 0; i < filled.length; i += 1) {
			if (region[i]) filled[i] = 1;
		}
	}
	paint(filled);

	// Everything still white and enclosed by ink inside the box joins the face.
	const reachedFromEdge = new Uint8Array(width * height);
	let head = 0;
	let tail = 0;
	const push = (i) => {
		if (!reachedFromEdge[i] && bgLike[i]) {
			reachedFromEdge[i] = 1;
			queue[tail++] = i;
		}
	};
	for (let x = left; x <= right; x += 1) {
		push(top * width + x);
		push(bottom * width + x);
	}
	for (let y = top; y <= bottom; y += 1) {
		push(y * width + left);
		push(y * width + right);
	}
	while (head < tail) {
		const i = queue[head++];
		const x = i % width;
		const y = (i - x) / width;
		if (x > left) push(i - 1);
		if (x < right) push(i + 1);
		if (y > top) push(i - width);
		if (y < bottom) push(i + width);
	}
	const holes = new Uint8Array(width * height);
	for (let y = top; y <= bottom; y += 1) {
		for (let x = left; x <= right; x += 1) {
			const i = y * width + x;
			if (bgLike[i] && !reachedFromEdge[i]) holes[i] = 1;
		}
	}
	paint(holes);
}

/**
 * Fill the white body below the face. The torso is open at the crop edge, so
 * keying makes it transparent; on each row, fill between the outermost ink
 * (shoulders/torso outline) to restore the body without spilling outside it.
 */
function fillBetweenInk(data, width, height, box) {
	const left = Math.max(0, Math.floor(box.left));
	const right = Math.min(width - 1, Math.ceil(box.right));
	const top = Math.max(0, Math.floor(box.top));
	const bottom = Math.min(height - 1, Math.ceil(box.bottom));

	for (let y = top; y <= bottom; y += 1) {
		let min = -1;
		let max = -1;
		for (let x = left; x <= right; x += 1) {
			const p = (y * width + x) * 4;
			const ink = !isBackgroundPixel(data[p], data[p + 1], data[p + 2], data[p + 3]);
			if (ink) {
				if (min === -1) min = x;
				max = x;
			}
		}
		if (min === -1 || max - min < 8) continue;
		for (let x = min + 1; x < max; x += 1) {
			const p = (y * width + x) * 4;
			if (isBackgroundPixel(data[p], data[p + 1], data[p + 2], data[p + 3])) {
				data[p] = 255;
				data[p + 1] = 255;
				data[p + 2] = 255;
				data[p + 3] = 255;
			}
		}
	}
}

async function buildFaces() {
	await mkdir(facesDir, { recursive: true });
	const circle = Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384"><circle cx="192" cy="192" r="192" fill="#fff"/></svg>`
	);

	for (const face of faces) {
		const input = path.join(assetDir, face.src);
		if (!existsSync(input)) {
			console.warn(`missing face source: ${input}`);
			continue;
		}

		const meta = await sharp(input).metadata();
		const half = face.size / 2;
		const left = Math.round(face.centre.x - half);
		const top = Math.round(face.centre.y - half);
		const padLeft = Math.max(0, -left);
		const padTop = Math.max(0, -top);
		const padRight = Math.max(0, left + face.size - (meta.width ?? 0));
		const padBottom = Math.max(0, top + face.size - (meta.height ?? 0));

		let pipeline;
		if (padLeft || padTop || padRight || padBottom) {
			const source = await sharp(input).ensureAlpha().png().toBuffer();
			pipeline = sharp(
				await sharp({
					create: {
						width: (meta.width ?? 0) + padLeft + padRight,
						height: (meta.height ?? 0) + padTop + padBottom,
						channels: 4,
						background: { r: 255, g: 255, b: 255, alpha: face.bg === 'none' ? 0 : 1 }
					}
				})
					.composite([{ input: source, left: padLeft, top: padTop }])
					.png()
					.toBuffer()
			);
		} else {
			pipeline = sharp(input).ensureAlpha();
		}

		pipeline = pipeline
			.extract({ left: left + padLeft, top: top + padTop, width: face.size, height: face.size })
			.resize(384, 384, { fit: 'fill' });
		if (face.flip) pipeline = pipeline.flop();

		const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });

		if (face.bg === 'flat') {
			const mask = backgroundMask(data, info.width, info.height);
			for (let i = 0; i < mask.length; i += 1) {
				if (mask[i]) data[i * 4 + 3] = 0;
			}
		}

		const scale = 384 / face.size;
		const mapPoint = (x, y) => {
			let px = (x - left) * scale;
			if (face.flip) px = 383 - px;
			return [px, (y - top) * scale];
		};
		const mappedBox = (box) => {
			const [x0, y0] = mapPoint(box.left, box.top);
			const [x1, y1] = mapPoint(box.right, box.bottom);
			return {
				left: Math.min(x0, x1),
				right: Math.max(x0, x1),
				top: Math.min(y0, y1),
				bottom: Math.max(y0, y1)
			};
		};

		if (face.fillBox) {
			fillFace(data, info.width, info.height, mappedBox(face.fillBox));
		}

		if (face.bodyBox) {
			fillBetweenInk(data, info.width, info.height, mappedBox(face.bodyBox));
		}

		// Some faces read much better on an opaque white disc than on the dark
		// reactor background. Flatten them to white before the circular mask.
		if (face.whiteBg) {
			for (let i = 0; i < data.length; i += 4) {
				const alpha = data[i + 3] / 255;
				data[i] = Math.round(data[i] * alpha + 255 * (1 - alpha));
				data[i + 1] = Math.round(data[i + 1] * alpha + 255 * (1 - alpha));
				data[i + 2] = Math.round(data[i + 2] * alpha + 255 * (1 - alpha));
				data[i + 3] = 255;
			}
		}

		const outPath = path.join(facesDir, face.out);
		await mkdir(path.dirname(outPath), { recursive: true });
		await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
			.composite([{ input: circle, blend: 'dest-in' }])
			.webp({ quality: 84, alphaQuality: 92, effort: 6 })
			.toFile(outPath);
	}
}

async function buildCat() {
	if (!ffmpegPath) {
		console.warn('ffmpeg-static unavailable, skipping cat');
		return;
	}
	const input = path.join(assetDir, catSource.src);
	if (!existsSync(input)) {
		console.warn(`missing cat source: ${input}`);
		return;
	}
	await mkdir(catDir, { recursive: true });

	const spin = path.join(catDir, 'cat-spin.webp');
	const { crop, cacheKey, similarity, blend } = catSource;
	execFileSync(
		ffmpegPath,
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-y',
			'-i',
			input,
			'-vf',
			[
				`trim=start_frame=${catSource.startFrame}`,
				'setpts=PTS-STARTPTS',
				`colorkey=0x${cacheKey.toString(16).padStart(6, '0')}:${similarity}:${blend}`,
				'despill=type=green:mix=1:expand=0.35',
				`crop=${crop.size}:${crop.size}:${crop.x}:${crop.y}`,
				`scale=${catSource.size}:${catSource.size}:flags=lanczos`,
				'format=rgba'
			].join(','),
			'-c:v',
			'libwebp_anim',
			'-lossless',
			'0',
			'-q:v',
			String(catSource.quality),
			'-compression_level',
			'6',
			'-loop',
			'0',
			spin
		],
		{ stdio: 'inherit' }
	);

	// The idle state is literally frame zero of the spin, so swapping between
	// the two never shifts the cat.
	await sharp(spin, { page: 0 })
		.webp({ quality: 84, effort: 6 })
		.toFile(path.join(catDir, 'cat-idle.webp'));
}

async function buildSounds() {
	if (!ffmpegPath) {
		console.warn('ffmpeg-static unavailable, skipping audio');
		return;
	}
	await mkdir(audioDir, { recursive: true });
	for (const sound of sounds) {
		const input = path.join(soundDir, sound.src);
		if (!existsSync(input)) {
			console.warn(`missing sound source: ${input}`);
			continue;
		}
		execFileSync(
			ffmpegPath,
			[
				'-hide_banner',
				'-loglevel',
				'error',
				'-y',
				...(sound.trim ? ['-ss', String(sound.trim)] : []),
				'-i',
				input,
				'-vn',
				'-c:a',
				'libopus',
				'-b:a',
				sound.bitrate,
				'-ar',
				'48000',
				'-ac',
				String(sound.channels),
				path.join(audioDir, sound.out)
			],
			{ stdio: 'inherit' }
		);
	}
}

function artPage({ width, height, icon = false }) {
	const backgroundData = fileToDataUri(
		path.join(assetDir, 'retro-futuristic-neon-theme.jpg'),
		'image/jpeg'
	);
	const fontData = fileToDataUri(
		path.join(
			root,
			'node_modules/@fontsource-variable/orbitron/files/orbitron-latin-wght-normal.woff2'
		),
		'font/woff2'
	);

	return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
	@font-face {
		font-family: 'Orbitron';
		src: url('${fontData}') format('woff2');
		font-weight: 100 900;
		font-display: block;
	}
	* { box-sizing: border-box; margin: 0; padding: 0; }
	html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: #06030f; }
	body {
		font-family: 'Orbitron', ui-sans-serif, system-ui, sans-serif;
		color: #f2f4ff;
		display: grid;
		place-items: center;
		position: relative;
	}
	.bg {
		position: absolute; inset: 0;
		background-image: ${backgroundData ? `url('${backgroundData}')` : 'none'};
		background-size: cover;
		background-position: center 42%;
		opacity: .52;
		filter: saturate(1.25) contrast(1.1);
	}
	.shade {
		position: absolute; inset: 0;
		background:
			radial-gradient(ellipse at 50% 42%, rgba(6,3,15,.25), rgba(6,3,15,.92) 72%),
			linear-gradient(180deg, rgba(6,3,15,.75), rgba(6,3,15,.35) 35%, rgba(6,3,15,.96));
	}
	.scan {
		position: absolute; inset: 0; opacity: .12; mix-blend-mode: overlay;
		background: repeating-linear-gradient(180deg, #fff 0 1px, transparent 1px 4px);
	}
	${icon ? iconStyles() : ogStyles()}
</style>
</head>
<body>
	<div class="bg"></div>
	<div class="shade"></div>
	<div class="scan"></div>
	${icon ? iconMarkup() : ogMarkup()}
</body>
</html>`;
}

function iconStyles() {
	return `
	.sheet { position: relative; display: grid; place-items: center; width: 100%; height: 100%; }
	.mark { width: 66%; height: 66%; filter: drop-shadow(0 0 42px rgba(34,232,255,.42)) drop-shadow(0 0 110px rgba(255,46,136,.25)); }
	.mark svg { display: block; width: 100%; height: 100%; }
	.sheet::before {
		content: ''; position: absolute; inset: 8%; border-radius: 28%;
		border: 2px solid rgba(34,232,255,.18);
	}
	`;
}

function iconMarkup() {
	return `<div class="sheet"><div class="mark">${logoMark(512)}</div></div>`;
}

function ogStyles() {
	return `
	.sheet { position: relative; width: 100%; height: 100%; padding: 54px 64px 46px; display: flex; flex-direction: column; justify-content: space-between; }
	.top { display: flex; align-items: center; gap: 20px; }
	.top svg { width: 76px; height: 76px; filter: drop-shadow(0 0 22px rgba(34,232,255,.35)); }
	.wordmark { font-size: 40px; font-weight: 800; letter-spacing: .18em; }
	.wordmark span { color: #3dffc0; }
	.wordmark b { color: #ff2e88; font-weight: 800; }
	.badge {
		margin-left: auto; font-size: 14px; letter-spacing: .18em; color: #9ef7ff;
		border: 1px solid rgba(34,232,255,.4); border-radius: 999px; padding: 10px 16px;
		background: rgba(6,3,15,.45);
	}
	.hero { position: relative; }
	.kicker { font-size: 16px; letter-spacing: .42em; color: #c3b7ff; margin-bottom: 18px; }
	.title { font-size: 86px; line-height: .98; font-weight: 900; letter-spacing: .02em; }
	.title .up { color: #3dffc0; text-shadow: 0 0 38px rgba(61,255,192,.45); }
	.title .or { color: #a89cc9; font-size: 48px; padding: 0 12px; }
	.title .down { color: #ff2e88; text-shadow: 0 0 38px rgba(255,46,136,.45); }
	.bottom { display: flex; align-items: flex-end; justify-content: space-between; }
	.meta { font-size: 17px; letter-spacing: .2em; color: #cfd3ee; display: flex; gap: 18px; align-items: center; }
	.dot { width: 7px; height: 7px; border-radius: 999px; background: #3dffc0; box-shadow: 0 0 14px #3dffc0; }
	.line { width: 390px; height: 72px; opacity: .9; }
	.grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(34,232,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,46,136,.07) 1px, transparent 1px); background-size: 64px 64px; mask-image: linear-gradient(180deg, transparent 40%, #000 100%); }
	`;
}

function ogMarkup() {
	return `
	<div class="sheet">
		<div class="grid"></div>
		<div class="top">
			${logoMark(76)}
			<div class="wordmark"><span>ROLL</span> <b>INU</b></div>
			<div class="badge">5 SECOND ROUNDS</div>
		</div>
		<div class="hero">
			<div class="kicker">CALL THE NEXT MOVE</div>
			<div class="title">SOL GOES <span class="up">UP</span><span class="or">/</span><span class="down">DOWN</span></div>
		</div>
		<div class="bottom">
			<div class="meta"><span class="dot"></span> 2X PAYOUT <span>·</span> NO FEE <span>·</span> INSTANT</div>
			<svg class="line" viewBox="0 0 390 72" fill="none">
				<path d="M2 58 L42 48 L72 53 L101 33 L132 40 L161 22 L195 29 L225 15 L254 23 L283 10 L318 17 L352 5 L388 12" stroke="#3dffc0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
				<path d="M2 58 L42 48 L72 53 L101 33 L132 40 L161 22 L195 29 L225 15 L254 23 L283 10 L318 17 L352 5 L388 12 L388 72 L2 72Z" fill="url(#chartFade)"/>
				<defs><linearGradient id="chartFade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3dffc0" stop-opacity=".25"/><stop offset="1" stop-color="#3dffc0" stop-opacity="0"/></linearGradient></defs>
			</svg>
		</div>
	</div>`;
}

async function buildArt() {
	await mkdir(iconsDir, { recursive: true });
	// The mark embeds the cat, so make sure the keyed still exists first.
	if (!existsSync(catIdlePath)) await buildCat();
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({
			viewport: { width: 1200, height: 630 },
			deviceScaleFactor: 1
		});
		await page.setContent(artPage({ width: 1200, height: 630 }), { waitUntil: 'load' });
		await page.evaluate(() => document.fonts.ready);
		await page.screenshot({ path: path.join(staticDir, 'og.png'), type: 'png' });

		const iconPage = await browser.newPage({
			viewport: { width: 512, height: 512 },
			deviceScaleFactor: 1
		});
		await iconPage.setContent(artPage({ width: 512, height: 512, icon: true }), {
			waitUntil: 'load'
		});
		await iconPage.screenshot({ path: path.join(iconsDir, 'icon-512.png'), type: 'png' });
		await iconPage.screenshot({ path: path.join(iconsDir, 'icon-maskable-512.png'), type: 'png' });

		for (const size of [192, 180, 32]) {
			await sharp(path.join(iconsDir, 'icon-512.png'))
				.resize(size, size)
				.png()
				.toFile(path.join(iconsDir, `icon-${size}.png`));
		}
	} finally {
		await browser.close();
	}

	await writeFile(path.join(staticDir, 'logo.svg'), logoMark(512));
	await writeFile(path.join(staticDir, 'favicon.svg'), logoMark(64));
}

async function main() {
	const requested = process.argv.slice(2);
	const groups = requested.length ? requested : ['faces', 'sounds', 'cat', 'art'];
	for (const group of groups) {
		if (group === 'faces') await buildFaces();
		else if (group === 'sounds') await buildSounds();
		else if (group === 'cat') await buildCat();
		else if (group === 'art') await buildArt();
		else {
			console.error(`unknown asset group: ${group}`);
			process.exitCode = 1;
			return;
		}
	}
	console.log(`assets built (${groups.join(', ')})`);
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
