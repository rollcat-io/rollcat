export function generateUUID(): string {
	// Use native crypto.randomUUID if in a secure context and available
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}

	// Fallback to crypto.getRandomValues if available
	if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
		return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => {
			const n = Number(c);
			return (n ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (n / 4)))).toString(16);
		});
	}

	// Pure Math.random fallback (safe for demo rounds / non-cryptographic IDs)
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		const v = c === 'x' ? r : (r & 0x3) | 0x8;
		return v.toString(16);
	});
}
