import { createAvatar } from '@dicebear/core';
import { create, meta, schema } from '@dicebear/croodles';
import svgPathBounds from 'svg-path-bounds';

const croodles = { create, meta, schema };

const CACHE_LIMIT = 400;
const cache = new Map<string, string>();

const VIEWBOX_SIZE = 256;
const VIEWBOX_MARGIN = 0.06;

interface Transform {
	scaleX: number;
	scaleY: number;
	tx: number;
	ty: number;
}

const IDENTITY: Transform = { scaleX: 1, scaleY: 1, tx: 0, ty: 0 };

const AVATAR_SIZES = [256, 192, 128, 96, 64, 48, 32];
const MAX_AVATAR_BYTES = 128 * 1024;
const UPLOAD_TYPES = /^image\/(png|jpe?g|webp)$/;
const UPLOAD_EXTENSIONS = /\.(png|jpe?g|webp)$/i;
const OUTPUT_TYPES: Array<{ type: string; quality?: number }> = [
	{ type: 'image/webp', quality: 0.86 },
	{ type: 'image/jpeg', quality: 0.86 },
	{ type: 'image/png' }
];

interface DecodedImage {
	source: CanvasImageSource;
	width: number;
	height: number;
	close: () => void;
}

/** Stable DiceBear croodles avatar for a player handle. */
export function avatarDataUri(seed: string, size = 24): string {
	const key = `${size}:${seed}`;
	const cached = cache.get(key);
	if (cached) return cached;

	const svg = createAvatar(croodles, {
		seed,
		size,
		scale: 92
	}).toString();
	const uri = `data:image/svg+xml;utf8,${encodeURIComponent(fitViewBox(svg))}`;

	if (cache.size >= CACHE_LIMIT) cache.clear();
	cache.set(key, uri);
	return uri;
}

/** Shrinks the viewBox to the drawn content so croodles fill the icon. */
function fitViewBox(svg: string): string {
	const bounds = contentBounds(svg);
	if (!bounds) return svg;

	const [minX, minY, maxX, maxY] = bounds;
	const width = maxX - minX;
	const height = maxY - minY;
	const side = Math.max(width, height) * (1 + VIEWBOX_MARGIN);
	if (!(side > 0) || side >= VIEWBOX_SIZE) return svg;

	const x = (minX + maxX) / 2 - side / 2;
	const y = (minY + maxY) / 2 - side / 2;
	const viewBox = [x, y, side, side].map(formatCoordinate).join(' ');
	return svg.replace(`viewBox="0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}"`, `viewBox="${viewBox}"`);
}

function contentBounds(svg: string): [number, number, number, number] | null {
	let transform = IDENTITY;
	const stack: Transform[] = [];
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;

	const tag = /<g\b([^>]*)>|<\/g>|<path\b([^>]*)>/g;
	for (const match of svg.matchAll(tag)) {
		if (match[0].startsWith('</g')) {
			transform = stack.pop() ?? IDENTITY;
			continue;
		}

		if (match[0].startsWith('<g')) {
			stack.push(transform);
			const value = /transform="([^"]+)"/.exec(match[1])?.[1];
			if (value) transform = combine(transform, parseTransform(value));
			continue;
		}

		const data = /d="([^"]+)"/.exec(match[2])?.[1];
		if (!data) continue;

		let box: [number, number, number, number];
		try {
			box = svgPathBounds(data);
		} catch {
			continue;
		}

		for (const [x, y] of [
			[box[0], box[1]],
			[box[2], box[1]],
			[box[0], box[3]],
			[box[2], box[3]]
		]) {
			const px = transform.tx + transform.scaleX * x;
			const py = transform.ty + transform.scaleY * y;
			minX = Math.min(minX, px);
			minY = Math.min(minY, py);
			maxX = Math.max(maxX, px);
			maxY = Math.max(maxY, py);
		}
	}

	if (!Number.isFinite(minX)) return null;
	return [minX, minY, maxX, maxY];
}

function parseTransform(value: string): Transform {
	let transform = IDENTITY;
	for (const match of value.matchAll(/(translate|scale)\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/g)) {
		const x = Number(match[2]);
		const y = match[3] === undefined ? x : Number(match[3]);
		transform =
			match[1] === 'translate'
				? combine(transform, { scaleX: 1, scaleY: 1, tx: x, ty: y })
				: combine(transform, { scaleX: x, scaleY: y, tx: 0, ty: 0 });
	}
	return transform;
}

function combine(outer: Transform, inner: Transform): Transform {
	return {
		scaleX: outer.scaleX * inner.scaleX,
		scaleY: outer.scaleY * inner.scaleY,
		tx: outer.tx + outer.scaleX * inner.tx,
		ty: outer.ty + outer.scaleY * inner.ty
	};
}

function formatCoordinate(value: number): string {
	return String(Math.round(value * 100) / 100);
}

/** Crop, resize, and encode an upload to the smallest bounded format. */
export async function avatarDataUriFromFile(file: File): Promise<string> {
	if (!UPLOAD_TYPES.test(file.type) && !(file.type === '' && UPLOAD_EXTENSIONS.test(file.name))) {
		throw new Error('PNG, JPG, OR WEBP ONLY');
	}

	const image = await decodeImage(file);
	try {
		for (const size of AVATAR_SIZES) {
			const canvas = drawSquare(image, size);
			const candidate = smallestDataUri(canvas);
			if (candidate) return candidate;
		}
	} finally {
		image.close();
	}

	throw new Error('THAT IMAGE IS TOO LARGE');
}

async function decodeImage(file: File): Promise<DecodedImage> {
	if (typeof createImageBitmap === 'function') {
		try {
			const bitmap = await createImageBitmap(file);
			return {
				source: bitmap,
				width: bitmap.width,
				height: bitmap.height,
				close: () => bitmap.close()
			};
		} catch {
			// Fall back to an image element below.
		}
	}

	const url = URL.createObjectURL(file);
	const image = new Image();
	image.decoding = 'async';
	try {
		await new Promise<void>((resolve, reject) => {
			image.onload = () => resolve();
			image.onerror = () => reject(new Error('THAT IMAGE COULD NOT BE READ'));
			image.src = url;
		});
	} catch (error) {
		URL.revokeObjectURL(url);
		throw error;
	}

	return {
		source: image,
		width: image.naturalWidth,
		height: image.naturalHeight,
		close: () => URL.revokeObjectURL(url)
	};
}

function drawSquare(image: DecodedImage, size: number): HTMLCanvasElement {
	const side = Math.min(image.width, image.height);
	if (side <= 0) throw new Error('THAT IMAGE COULD NOT BE READ');

	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('THAT IMAGE COULD NOT BE READ');

	context.imageSmoothingEnabled = true;
	context.imageSmoothingQuality = 'high';
	context.drawImage(
		image.source,
		(image.width - side) / 2,
		(image.height - side) / 2,
		side,
		side,
		0,
		0,
		size,
		size
	);
	return canvas;
}

function smallestDataUri(canvas: HTMLCanvasElement): string | null {
	let smallest: string | null = null;
	for (const { type, quality } of OUTPUT_TYPES) {
		const uri = quality === undefined ? canvas.toDataURL(type) : canvas.toDataURL(type, quality);
		if (!uri.startsWith(`data:${type};base64,`)) continue;
		if (smallest === null || uri.length < smallest.length) smallest = uri;
	}
	if (smallest === null || dataUriByteLength(smallest) > MAX_AVATAR_BYTES) return null;
	return smallest;
}

function dataUriByteLength(uri: string): number {
	const payload = uri.slice(uri.indexOf(',') + 1);
	const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
	return Math.floor((payload.length * 3) / 4) - padding;
}
