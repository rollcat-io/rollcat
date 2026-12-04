import { createAvatar } from '@dicebear/core';
import { create, meta, schema } from '@dicebear/bottts';

const bottts = { create, meta, schema };

const CACHE_LIMIT = 400;
const cache = new Map<string, string>();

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

/** Stable DiceBear bottts avatar for a player handle. */
export function avatarDataUri(seed: string, size = 24): string {
	const key = `${size}:${seed}`;
	const cached = cache.get(key);
	if (cached) return cached;

	const uri = createAvatar(bottts, {
		seed,
		size,
		radius: 50,
		scale: 92
	}).toDataUri();

	if (cache.size >= CACHE_LIMIT) cache.clear();
	cache.set(key, uri);
	return uri;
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
