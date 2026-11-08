const CACHE = 'roll-inu-static-v1';
const PRECACHE = [
	'/favicon.svg',
	'/icons/icon-192.png',
	'/icons/icon-512.png',
	'/faces/flat/face-smirk.webp',
	'/audio/win.ogg',
	'/audio/lose.ogg'
];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(PRECACHE).catch(() => undefined))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
			)
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;

	// Never cache navigations: they contain the signed-in player's balance and
	// other per-user HTML. Static assets are safe to cache.
	if (request.mode === 'navigate') return;

	if (/^\/(_app\/immutable|icons|faces|audio)\//.test(url.pathname)) {
		event.respondWith(
			caches.match(request).then((cached) => {
				if (cached) return cached;
				return fetch(request).then((response) => {
					if (response.ok) {
						const copy = response.clone();
						caches.open(CACHE).then((cache) => cache.put(request, copy));
					}
					return response;
				});
			})
		);
	}
});
