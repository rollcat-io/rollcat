<script lang="ts">
	import { untrack } from 'svelte';
	import { requestUpdateProfile } from '#lib/api/profile';
	import { avatarDataUriFromFile } from '#lib/game/avatar';
	import { useGameContext } from '#lib/game/context';
	import { USERNAME_MAX_LENGTH, validateUsername } from '#lib/game/profile';
	import type { SessionUser } from '#lib/game/types';
	import Avatar from './Avatar.svelte';
	import Modal from './Modal.svelte';

	let { session }: { session: SessionUser } = $props();

	const { auth } = useGameContext();

	let name = $state(untrack(() => session.name));
	let avatarData = $state<string | null>(null);
	let avatarRemoved = $state(false);
	let busy = $state(false);
	let uploading = $state(false);
	let error = $state<string | null>(null);

	const avatarSrc = $derived(avatarData ?? (avatarRemoved ? null : session.avatar));
	const hasCustomAvatar = $derived(avatarSrc !== null);
	const invalid = $derived(validateUsername(name));
	const dirty = $derived(name.trim() !== session.name || avatarData !== null || avatarRemoved);

	async function chooseFile(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0] ?? null;
		input.value = '';
		if (!file || busy || uploading) return;

		error = null;
		uploading = true;
		try {
			avatarData = await avatarDataUriFromFile(file);
			avatarRemoved = false;
		} catch (caught) {
			error = caught instanceof Error ? caught.message : 'THAT IMAGE COULD NOT BE READ';
		} finally {
			uploading = false;
		}
	}

	function removeAvatar(): void {
		if (busy || uploading) return;
		avatarData = null;
		avatarRemoved = true;
		error = null;
	}

	async function save(): Promise<void> {
		if (busy || uploading) return;
		const problem = validateUsername(name);
		if (problem) {
			error = problem;
			return;
		}
		error = null;
		busy = true;
		try {
			const avatar = avatarData ?? (avatarRemoved ? '' : null);
			const updated = await requestUpdateProfile(name.trim(), avatar);
			auth.applyProfile(updated);
		} catch (caught) {
			error = caught instanceof Error ? caught.message : 'COULD NOT UPDATE PROFILE';
		} finally {
			busy = false;
		}
	}

	function onsubmit(event: SubmitEvent): void {
		event.preventDefault();
		void save();
	}
</script>

<Modal label="Edit profile" onclose={() => auth.closeProfile()}>
	<form class="flex flex-col gap-4 pt-1" {onsubmit}>
		<div class="flex justify-center">
			<div class="relative" aria-busy={uploading}>
				<label class="relative block cursor-pointer" title="Upload profile picture">
					<input
						class="sr-only"
						type="file"
						accept="image/png,image/jpeg,image/webp"
						onchange={chooseFile}
						disabled={busy || uploading}
						aria-label="Upload profile picture"
					/>
					<Avatar
						seed={name.trim() || session.name}
						avatar={avatarSrc}
						size={92}
						class="shadow-[0_0_38px_rgba(164,92,255,0.2)] ring-2 ring-violet/35 {uploading
							? 'opacity-55'
							: ''}"
					/>
					<span
						class="pointer-events-none absolute -right-1 -bottom-1 grid size-8.5 place-items-center rounded-full border border-violet/40 bg-[#0d0819] text-[#d8c9ff] shadow-[0_6px_20px_rgba(0,0,0,0.55)] [&_svg]:size-4"
						aria-hidden="true"
					>
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.7"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path d="M4 8.5h3l1.5-2h7l1.5 2h3v10H4z" />
							<circle cx="12" cy="13" r="3.2" />
						</svg>
					</span>
				</label>
				{#if hasCustomAvatar}
					<button
						type="button"
						class="absolute -top-1 -left-1 grid size-6.5 cursor-pointer place-items-center rounded-full border border-white/15 bg-[#0d0819] text-[15px] leading-none text-muted shadow-[0_6px_18px_rgba(0,0,0,0.5)] transition-colors hover:border-hot/50 hover:text-hot disabled:cursor-not-allowed disabled:opacity-40"
						onclick={removeAvatar}
						disabled={busy || uploading}
						aria-label="Remove profile picture"
						title="Remove profile picture"
					>
						×
					</button>
				{/if}
			</div>
		</div>

		<label class="block">
			<span class="sr-only">Username</span>
			<input
				class="w-full rounded-xl border border-white/10 bg-white/3 px-3.5 py-3 text-center font-display text-[14px] font-semibold tracking-[0.08em] text-[#f1f4ff] transition-colors outline-none placeholder:text-muted/60 focus:border-violet/55"
				bind:value={name}
				maxlength={USERNAME_MAX_LENGTH}
				autocomplete="nickname"
				spellcheck="false"
				placeholder="USERNAME"
				aria-invalid={invalid !== null}
			/>
		</label>

		{#if error}
			<p
				class="m-0 rounded-lg border border-hot/30 bg-hot/10 px-3 py-2.5 text-[10px] leading-[1.4] tracking-[0.08em] text-[#ffd4e6]"
				role="alert"
			>
				{error}
			</p>
		{/if}

		<button
			type="submit"
			class="cursor-pointer rounded-xl border border-neon/45 bg-neon/10 px-3 py-3.5 text-[11px] font-bold tracking-[0.2em] text-neon transition-[background,border-color] hover:enabled:border-neon/70 hover:enabled:bg-neon/15 disabled:cursor-not-allowed disabled:opacity-35"
			disabled={busy || uploading || !dirty || invalid !== null}
		>
			{busy ? 'SAVING…' : 'SAVE'}
		</button>
	</form>
</Modal>
