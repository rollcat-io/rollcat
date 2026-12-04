export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;

const USERNAME_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9 _-]*[A-Za-z0-9])?$/;

/** Mirrors the server rule so the editor can fail before a round trip. */
export function validateUsername(value: string): string | null {
	const name = value.trim();
	if (name.length < USERNAME_MIN_LENGTH || name.length > USERNAME_MAX_LENGTH) {
		return `USERNAME MUST BE ${USERNAME_MIN_LENGTH}–${USERNAME_MAX_LENGTH} CHARACTERS`;
	}
	if (!USERNAME_PATTERN.test(name)) {
		return 'LETTERS, NUMBERS, SPACES, _ OR -';
	}
	return null;
}
