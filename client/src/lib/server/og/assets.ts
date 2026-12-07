import { GlobalFonts, loadImage, type Image } from '@napi-rs/canvas';

import orbitronSource from '#lib/assets/og/fonts/orbitron.woff2?inline';
import interSource from '#lib/assets/og/fonts/inter.woff2?inline';
import brandSource from '#lib/assets/og/brand-icon.png?inline';
import catSource from '#lib/assets/og/cat-idle.webp?inline';
import dogeSource from '#lib/assets/og/muscle-doge.webp?inline';
import solanaSource from '#lib/assets/og/solana-icon.svg?inline';
import pepeSource from '#lib/assets/og/faces/face-flat-pepe.webp?inline';
import soySource from '#lib/assets/og/faces/face-flat-soy.webp?inline';
import wojakSource from '#lib/assets/og/faces/face-flat-wojak.webp?inline';
import smirkSource from '#lib/assets/og/faces/face-smirk.webp?inline';
import boomerSource from '#lib/assets/og/faces/face-win-boomer.webp?inline';
import coomerSource from '#lib/assets/og/faces/face-win-coomer.webp?inline';
import winSoySource from '#lib/assets/og/faces/face-win-soy.webp?inline';
import bogdanoffSource from '#lib/assets/og/faces/face-lose-bogdanoff.webp?inline';
import copeSource from '#lib/assets/og/faces/face-lose-cope.webp?inline';
import crySource from '#lib/assets/og/faces/face-lose-cry.webp?inline';
import doomerSource from '#lib/assets/og/faces/face-lose-doomer.webp?inline';
import rageSource from '#lib/assets/og/faces/face-lose-rage.webp?inline';

function dataUriBuffer(source: string): Buffer {
	const comma = source.indexOf(',');
	const meta = source.slice(0, comma);
	const payload = source.slice(comma + 1);
	if (/;base64$/i.test(meta)) return Buffer.from(payload, 'base64');
	return Buffer.from(decodeURIComponent(payload), 'utf8');
}

let fontsRegistered = false;

export function registerOgFonts(): void {
	if (fontsRegistered) return;
	GlobalFonts.register(dataUriBuffer(orbitronSource), 'Orbitron');
	GlobalFonts.register(dataUriBuffer(interSource), 'Inter');
	fontsRegistered = true;
}

const imageCache = new Map<string, Promise<Image>>();

function load(source: string): Promise<Image> {
	const cached = imageCache.get(source);
	if (cached) return cached;
	const pending = loadImage(dataUriBuffer(source));
	imageCache.set(source, pending);
	return pending;
}

export const ogAssets = {
	brand: load(brandSource),
	cat: load(catSource),
	doge: load(dogeSource),
	solana: load(solanaSource),
	faces: {
		pepe: load(pepeSource),
		soy: load(soySource),
		wojak: load(wojakSource),
		smirk: load(smirkSource),
		boomer: load(boomerSource),
		coomer: load(coomerSource),
		winSoy: load(winSoySource),
		bogdanoff: load(bogdanoffSource),
		cope: load(copeSource),
		cry: load(crySource),
		doomer: load(doomerSource),
		rage: load(rageSource)
	}
};

export function loadBufferImage(buffer: Buffer): Promise<Image> {
	return loadImage(buffer);
}
