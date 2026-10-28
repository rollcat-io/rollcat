import { browser } from '$app/env';

type SoundName = 'win' | 'lose' | 'lose-rage';

const STORAGE_KEY = 'upupgo:sound';

export class SoundStore {
	enabled = $state(true);
	private initialized = false;
	private unlocked = false;
	private music: HTMLAudioElement | null = null;

	init(): void {
		if (!browser || this.initialized) return;
		this.initialized = true;
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === '0') this.enabled = false;
	}

	unlock(): void {
		if (!browser || !this.enabled) return;
		this.unlocked = true;
		this.startMusic();
	}

	toggle(): void {
		this.enabled = !this.enabled;
		if (browser) localStorage.setItem(STORAGE_KEY, this.enabled ? '1' : '0');
		if (!this.enabled) {
			this.music?.pause();
		} else {
			this.unlocked = true;
			this.startMusic();
		}
	}

	play(name: SoundName): void {
		if (!browser || !this.enabled || !this.unlocked) return;
		const audio = new Audio(`/audio/${name}.ogg`);
		audio.volume = name === 'win' ? 0.7 : 0.55;
		void audio.play().catch(() => undefined);
	}

	destroy(): void {
		this.music?.pause();
		this.music = null;
	}

	private startMusic(): void {
		if (!browser || !this.enabled) return;
		if (!this.music) {
			this.music = new Audio('/audio/music.ogg');
			this.music.loop = true;
			this.music.volume = 0.24;
			this.music.preload = 'auto';
		}
		void this.music.play().catch(() => undefined);
	}
}
