/**
 * Renders raster experiments for the ROLLCAT token mark into
 * `static/logo-lab`. These are throwaway variants for the /logo route: bright
 * backgrounds, a face-only crop, "confused" stars and a propeller cap.
 *
 * Run with: npm run logo:lab
 * Source art: ../upupgo-gallery/token-icon/spinning-cat-clean-high-res.png
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetDir = process.env.ASSET_DIR ?? path.resolve(root, '../../upupgo-gallery');
const source = path.join(assetDir, 'token-icon', 'spinning-cat-clean-high-res.png');
const outDir = path.join(root, 'static', 'logo-lab');

// Render at 1024. Overlay art is authored on a 512 design grid and scaled up
// via the SVG viewBox, so every mark gets a native high-resolution raster.
const SIZE = 1024;
const DESIGN = 512;

/**
 * Cut from the 894px source. Chosen so the eyes and head land where they did
 * in the 512 explorations.
 */
const faceCrop = { left: 350, top: 116, width: 428, height: 378 };
const catHeight = 904;

const palettes = {
	green: { top: '#a6ffb8', bottom: '#00bf52', glow: '#f2fff5', cap: '#e33b3b', capInk: '#241504' },
	orange: { top: '#ffdf7d', bottom: '#ff6400', glow: '#fff7e2', cap: '#2f7dff', capInk: '#101c33' },
	lime: { top: '#f7ff9c', bottom: '#a6d600', glow: '#fbffe6', cap: '#e33b3b', capInk: '#241504' },
	sky: { top: '#b4ebff', bottom: '#0b86ea', glow: '#f0fbff', cap: '#e33b3b', capInk: '#241504' }
};

const background = ({ top, bottom, glow }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${DESIGN} ${DESIGN}">
	<defs>
		<linearGradient id="bg" x1=".08" y1="0" x2=".55" y2="1">
			<stop offset="0" stop-color="${top}"/>
			<stop offset=".55" stop-color="${bottom}"/>
			<stop offset="1" stop-color="${bottom}"/>
		</linearGradient>
		<radialGradient id="halo" cx=".5" cy=".62" r=".5">
			<stop offset="0" stop-color="${glow}" stop-opacity=".5"/>
			<stop offset=".62" stop-color="${glow}" stop-opacity=".12"/>
			<stop offset="1" stop-color="${glow}" stop-opacity="0"/>
		</radialGradient>
		<radialGradient id="vignette" cx=".5" cy=".45" r=".72">
			<stop offset=".55" stop-color="#000" stop-opacity="0"/>
			<stop offset="1" stop-color="#000" stop-opacity=".18"/>
		</radialGradient>
	</defs>
	<rect width="${DESIGN}" height="${DESIGN}" fill="url(#bg)"/>
	<circle cx="256" cy="322" r="248" fill="url(#halo)"/>
	<rect width="${DESIGN}" height="${DESIGN}" fill="url(#vignette)"/>
</svg>`;

const starPath = (cx, cy, r, rot = 0) => {
	const points = [];
	for (let i = 0; i < 10; i++) {
		const radius = i % 2 === 0 ? r : r * 0.44;
		const angle = (Math.PI / 5) * i - Math.PI / 2 + rot;
		points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
	}
	return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
};

const starMark = (cx, cy, r, rot) => `
	<path d="${starPath(cx, cy, r, rot)}" fill="#ffd23f" stroke="#2a1a08" stroke-width="${Math.max(
		4,
		r * 0.16
	).toFixed(1)}" stroke-linejoin="round"/>`;

/** Three tilted stars with a few orbiting specks — "the cat is rolling". */
const starsOverlay = () => `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${DESIGN} ${DESIGN}">
	<g>
		${starMark(352, 68, 45, -0.18)}
		${starMark(447, 131, 28, 0.32)}
		${starMark(407, 22, 19, 0.5)}
		<g fill="#ffd23f" stroke="#2a1a08" stroke-width="5">
			<circle cx="304" cy="120" r="7"/>
			<circle cx="472" cy="68" r="6"/>
			<circle cx="358" cy="12" r="5"/>
		</g>
	</g>
</svg>`;

/**
 * Dizzy orbit: a thin ring looping the head with stars riding it. The back
 * half renders behind the cat and the front half on top, so the ring reads as
 * circling the head instead of sitting on it like a halo.
 */
const orbit = { cx: 256, cy: 110, rx: 205, ry: 60, tilt: -13 };

const orbitPoint = (angle) => {
	const a = (angle * Math.PI) / 180;
	const x = Math.cos(a) * orbit.rx;
	const y = Math.sin(a) * orbit.ry;
	const t = (orbit.tilt * Math.PI) / 180;
	return {
		x: orbit.cx + x * Math.cos(t) - y * Math.sin(t),
		y: orbit.cy + x * Math.sin(t) + y * Math.cos(t)
	};
};

const orbitStars = [
	{ angle: -135, r: 22, spin: -0.3, half: 'back' },
	{ angle: -90, r: 16, spin: 0.2, half: 'back' },
	{ angle: -45, r: 24, spin: -0.1, half: 'back' },
	{ angle: 20, r: 18, spin: 0.35, half: 'front' },
	{ angle: 90, r: 26, spin: 0.1, half: 'front' },
	{ angle: 160, r: 18, spin: -0.25, half: 'front' }
];

const orbitOverlay = (half) => {
	const stars = orbitStars
		.filter((star) => star.half === half)
		.map((star) => {
			const { x, y } = orbitPoint(star.angle);
			return starMark(x, y, star.r, star.spin);
		})
		.join('');
	return `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${DESIGN} ${DESIGN}">
	<defs>
		<clipPath id="orbit-front">
			<rect x="-320" y="0" width="640" height="320" transform="translate(${orbit.cx} ${orbit.cy}) rotate(${orbit.tilt})"/>
		</clipPath>
	</defs>
	<g${half === 'front' ? ' clip-path="url(#orbit-front)"' : ''}>
		<ellipse cx="${orbit.cx}" cy="${orbit.cy}" rx="${orbit.rx}" ry="${orbit.ry}" transform="rotate(${orbit.tilt} ${orbit.cx} ${orbit.cy})" fill="none" stroke="#fff8e6" stroke-width="9"/>
		${stars}
	</g>
</svg>`;
};

const orbitBuffers = async () => ({
	back: await rasterize(orbitOverlay('back')),
	front: await rasterize(orbitOverlay('front'))
});

/** Flat propeller beanie, tilted onto the crown of the head. */
const capOverlay = ({ cap, capInk }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${DESIGN} ${DESIGN}">
	<g transform="translate(256 150) rotate(-7)">
		<g stroke="${capInk}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
			<path d="M-88 -16 C-88 -108 88 -108 88 -16 Z" fill="${cap}"/>
			<rect x="-92" y="-22" width="184" height="34" rx="17" fill="${cap}"/>
			<rect x="-9" y="-124" width="18" height="26" rx="4" fill="${cap}"/>
			<rect x="-100" y="-140" width="200" height="19" rx="9.5" fill="#ffd23f" transform="rotate(-3)"/>
			<circle cx="0" cy="-130" r="13" fill="#ffd23f"/>
		</g>
		<path d="M-58 -48 C-58 -84 -16 -92 10 -90" fill="none" stroke="#ffffff" stroke-opacity=".34" stroke-width="9" stroke-linecap="round"/>
	</g>
</svg>`;

const rasterize = (svg) => sharp(Buffer.from(svg)).png().toBuffer();

/** A soft silhouette behind the cat: sticker keyline plus a grounded shadow. */
async function silhouette(
	png,
	{ grow = 0, blur = 0, color = [255, 255, 255], opacity = 1, dx = 0, dy = 0 }
) {
	const { width, height } = await sharp(png).metadata();
	let mask = sharp(png).ensureAlpha().extractChannel('alpha');
	// `grow` expands the shape with a hard edge (sticker keyline); `blur`
	// softens the result (drop shadow), so the two compose in that order.
	if (grow) mask = mask.blur(grow).threshold(30);
	if (blur) mask = mask.blur(blur);
	const alpha = await mask.raw().toBuffer();
	const rgba = Buffer.alloc(width * height * 4);
	for (let i = 0; i < width * height; i++) {
		rgba[i * 4] = color[0];
		rgba[i * 4 + 1] = color[1];
		rgba[i * 4 + 2] = color[2];
		rgba[i * 4 + 3] = Math.round(alpha[i] * opacity);
	}
	return { input: rgba, raw: { width, height, channels: 4 }, left: dx, top: dy };
}

async function catLayer() {
	const cat = await sharp(source)
		.extract(faceCrop)
		.resize(SIZE, catHeight, { fit: 'fill', kernel: 'lanczos3' })
		.modulate({ saturation: 1.18, brightness: 1.05 })
		.linear(1.05, -5)
		.sharpen({ sigma: 1.4 })
		.png()
		.toBuffer();
	return { cat, left: 0, top: SIZE - catHeight };
}

async function catBodyLayer() {
	const cat = await sharp(source)
		.trim({ threshold: 8 })
		.resize({ height: 940, kernel: 'lanczos3' })
		.modulate({ saturation: 1.18, brightness: 1.05 })
		.linear(1.05, -5)
		.sharpen({ sigma: 1.4 })
		.png()
		.toBuffer();
	const { width, height } = await sharp(cat).metadata();
	return { cat, left: Math.round((SIZE - width) / 2), top: SIZE - height - 48 };
}

async function buildIcon({ palette, variant }) {
	const face = variant !== 'body';
	const { cat, left, top } = face ? await catLayer() : await catBodyLayer();
	const colors = palettes[palette];

	const layers = [];
	const dizzy = variant === 'dizzy' ? await orbitBuffers() : null;
	if (dizzy) layers.push({ input: dizzy.back, left: 0, top: 0 });

	const shadow = await silhouette(cat, {
		blur: 32,
		color: [0, 0, 0],
		opacity: 0.32,
		dx: left + 8,
		dy: top + 40
	});
	const keyline = await silhouette(cat, {
		grow: 12,
		color: [255, 255, 255],
		opacity: 0.95,
		dx: left,
		dy: top
	});
	layers.push(shadow, keyline, { input: cat, left, top });

	if (variant === 'stars') layers.push({ input: await rasterize(starsOverlay()), left: 0, top: 0 });
	if (variant === 'cap')
		layers.push({ input: await rasterize(capOverlay(colors)), left: 0, top: 0 });
	if (dizzy) layers.push({ input: dizzy.front, left: 0, top: 0 });

	const composed = await sharp(await rasterize(background(colors)))
		.composite(layers)
		.png()
		.toBuffer();

	const name = `${palette}-${variant}`;
	// Palette PNG keeps the 1024 marks near 340 KB each with no visible loss.
	await sharp(composed)
		.png({ palette: true, quality: 92, colours: 256, compressionLevel: 9 })
		.toFile(path.join(outDir, `${name}.png`));
	for (const small of [64, 32, 16]) {
		await sharp(composed)
			.resize(small, small, { kernel: 'lanczos3' })
			.png({ compressionLevel: 9 })
			.toFile(path.join(outDir, `${name}-${small}.png`));
	}
	return name;
}

const matrix = {
	green: ['body', 'face', 'stars', 'dizzy', 'cap'],
	orange: ['body', 'face', 'stars', 'dizzy', 'cap'],
	lime: ['face', 'stars'],
	sky: ['face', 'cap']
};

async function main() {
	if (!existsSync(source)) {
		console.warn(`missing cat cutout: ${source}`);
		return;
	}
	await mkdir(outDir, { recursive: true });
	for (const file of await readdir(outDir)) {
		if (file.endsWith('.png')) await unlink(path.join(outDir, file));
	}

	const names = [];
	for (const [palette, variants] of Object.entries(matrix)) {
		for (const variant of variants) names.push(await buildIcon({ palette, variant }));
	}
	console.log(`rendered ${names.length} marks -> static/logo-lab`);
}

await main();
