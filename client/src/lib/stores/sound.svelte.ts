import { browser } from '$app/env';

type SoundName =
	| 'win'
	| 'lose'
	| 'lose-rage'
	| 'icu-scream'
	| 'horror-scream'
	| 'ooga-booga'
	| 'ourlana-anthem'
	| 'habibi-come-to-dubai';

const SOUND_FILE: Record<SoundName, string> = {
	win: 'win.ogg',
	lose: 'lose.ogg',
	'lose-rage': 'lose-rage.ogg',
	'icu-scream': 'icu-scream.ogg',
	'horror-scream': 'horror-scream.ogg',
	'ooga-booga': 'ooga-booga.ogg',
	'ourlana-anthem': 'ourlana-anthem.ogg',
	'habibi-come-to-dubai': 'habibi-come-to-dubai.mp3'
};

const STORAGE_KEY = 'rollcat:sound';

// Music is mixed well below the stingers, but the stingers are mastered much
// hotter than the loop, so they need extra headroom to sit under it.
const MUSIC_VOLUME = 0.5;
const SOUND_VOLUME: Record<SoundName, number> = {
	win: 0.35,
	lose: 0.3,
	'lose-rage': 0.25,
	'icu-scream': 0.4,
	'horror-scream': 0.42,
	'ooga-booga': 0.5,
	'ourlana-anthem': 0.42,
	'habibi-come-to-dubai': 0.5
};

export class SoundStore {
	enabled = $state(true);
	private initialized = false;
	private unlocked = false;
	private musicSuspended = false;
	private music: HTMLAudioElement | null = null;
	private oneShots: Partial<Record<SoundName, HTMLAudioElement>> = {};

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
		const audio = new Audio(`/audio/${SOUND_FILE[name]}`);
		audio.volume = SOUND_VOLUME[name];
		this.oneShots[name]?.pause();
		this.oneShots[name] = audio;
		audio.addEventListener('ended', () => {
			if (this.oneShots[name] === audio) delete this.oneShots[name];
		});
		void audio.play().catch(() => undefined);
	}

	/** Cuts a one-shot short, for scenes the player skips before it finishes. */
	stop(name: SoundName): void {
		const audio = this.oneShots[name];
		if (!audio) return;
		delete this.oneShots[name];
		audio.pause();
		audio.currentTime = 0;
	}

	/** Silences the background track while a cutscene with its own stinger plays. */
	suspendMusic(): void {
		this.musicSuspended = true;
		this.music?.pause();
	}

	/** Restarts the background track after the cutscene closes. */
	resumeMusic(): void {
		if (!this.musicSuspended) return;
		this.musicSuspended = false;
		if (this.unlocked) this.startMusic();
	}

	destroy(): void {
		this.music?.pause();
		this.music = null;
		this.musicSuspended = false;
		for (const audio of Object.values(this.oneShots)) audio.pause();
		this.oneShots = {};
	}

	private startMusic(): void {
		if (!browser || !this.enabled || this.musicSuspended) return;
		if (!this.music) {
			this.music = new Audio('/audio/music.ogg');
			this.music.loop = true;
			this.music.volume = MUSIC_VOLUME;
			this.music.preload = 'auto';
		}
		void this.music.play().catch(() => undefined);
	}
}
