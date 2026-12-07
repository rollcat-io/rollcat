export function pngResponse(buffer: Buffer): Response {
	return new Response(new Uint8Array(buffer), {
		headers: {
			'content-type': 'image/png',
			'content-length': String(buffer.byteLength),
			'cache-control': 'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400'
		}
	});
}
