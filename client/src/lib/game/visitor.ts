import { browser } from '$app/env';

const VISITOR_KEY = 'rollcat:visitor';

function randomId(): string {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

/** Stable per-browser id used only for the online presence counter. */
export function getVisitorId(): string {
	if (!browser) return '';
	try {
		const existing = localStorage.getItem(VISITOR_KEY);
		if (existing && existing.length >= 8) return existing;
		const id = randomId();
		localStorage.setItem(VISITOR_KEY, id);
		return id;
	} catch {
		return randomId();
	}
}
