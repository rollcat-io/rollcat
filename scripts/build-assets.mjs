/**
 * Builds the static art, icons and audio used by the game from the raw asset
 * folders next door. Run with: npm run assets (or `node scripts/build-assets.mjs cat`
 * to rebuild a single group: faces, sounds, cat, art).
 *
 * Sources (override with ASSET_DIR / SOUND_DIR):
 *   ../upupgo-gallery  -> faces, spinning cat, background art
 *   ../upupgo-sounds   -> music + stingers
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
const assetDir = process.env.ASSET_DIR ?? path.resolve(root, '../upupgo-gallery');
const soundDir = process.env.SOUND_DIR ?? path.resolve(root, '../upupgo-sounds');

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
	</defs>
	<circle cx="256" cy="256" r="248" fill="#06030f"/>
	<circle cx="256" cy="256" r="240" fill="url(#halo)"/>
	<circle cx="256" cy="256" r="228" fill="none" stroke="#22e8ff" stroke-opacity=".55" stroke-width="5" stroke-dasharray="7 20"/>
	<circle cx="256" cy="256" r="196" fill="none" stroke="url(#neon)" stroke-opacity=".7" stroke-width="8"/>
	<path d="M256 92 L396 271 H313 V420 H199 V271 H116 Z" fill="url(#neon)"/>
	<path d="M256 92 L396 271 H313 V420 H199 V271 H116 Z" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="5"/>
</svg>`;

const faces = [
	{
		out: 'flat/face-smirk.webp',
		src: 'Pngimg.com_-_wojak_PNG109603.webp',
		crop: { left: 0, top: 45, width: 491, height: 491 }
	},
	{
		out: 'win/face-win-coomer.webp',
		src: 'Coomer.webp',
		crop: { left: 90, top: 0, width: 820, height: 820 }
	},
	{
		out: 'win/face-win-boomer.webp',
		src: 'Boomer_Wojak.webp',
		crop: { left: 20, top: 0, width: 340, height: 340 }
	},
	{
		out: 'win/face-win-soy.webp',
		src: 'soyjack.png',
		crop: { left: 0, top: 40, width: 600, height: 600 }
	},
	{
		out: 'lose/face-lose-cry.webp',
		src: 'Crying_wojak.webp',
		crop: { left: 16, top: 0, width: 600, height: 600 }
	},
	{
		out: 'lose/face-lose-doomer.webp',
		src: 'Doomer.webp',
		crop: { left: 61, top: 0, width: 427, height: 427 }
	},
	{
		out: 'lose/face-lose-bogdanoff.webp',
		src: 'bogdanoff-call.jpg',
		crop: { left: 150, top: 10, width: 620, height: 620 }
	},
	{
		out: 'lose/face-lose-rage.webp',
		src: 'PngItem_2964915.webp',
		crop: { left: 0, top: 20, width: 584, height: 584 }
	},
	{
		out: 'lose/face-lose-cope.webp',
		src: 'I_hug_that_feel.webp',
		crop: { left: 100, top: 60, width: 400, height: 400 }
	},
	{
		out: 'flat/face-flat-wojak.webp',
		src: 'flatline/3573_5c55a9d50b1bcbde.png',
		crop: { left: 260, top: 0, width: 740, height: 740 }
	},
	{
		out: 'flat/face-flat-soy.webp',
		src: 'flatline/4342_d970892726f543ea.png',
		crop: { left: 50, top: 20, width: 720, height: 720 }
	},
	{
		out: 'flat/face-flat-pepe.webp',
		src: 'flatline/pepe-sweating.webp',
		crop: { left: 0, top: 10, width: 400, height: 400 }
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
		const outPath = path.join(facesDir, face.out);
		await mkdir(path.dirname(outPath), { recursive: true });
		await sharp(input)
			.extract(face.crop)
			.resize(384, 384, { fit: 'cover' })
			.ensureAlpha()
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
			<div class="wordmark"><span>UP</span>UP<b>GO</b></div>
			<div class="badge">5 SECOND ROUNDS</div>
		</div>
		<div class="hero">
			<div class="kicker">CALL THE NEXT MOVE</div>
			<div class="title">SOL GOES <span class="up">UP</span><span class="or">/</span><span class="down">DOWN</span></div>
		</div>
		<div class="bottom">
			<div class="meta"><span class="dot"></span> 2X PAYOUT <span>·</span> 1% FEE <span>·</span> INSTANT</div>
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
