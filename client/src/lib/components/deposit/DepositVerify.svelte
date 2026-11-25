<script lang="ts">
	let {
		signature = $bindable(),
		verifying,
		onsubmit
	}: { signature: string; verifying: boolean; onsubmit: () => void } = $props();
</script>

<form
	class="flex gap-2"
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit();
	}}
>
	<input
		class="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/2 p-3 font-mono text-[12px] text-[#edf0ff] outline-none focus:border-ice/40"
		bind:value={signature}
		placeholder="Paste transaction signature"
		autocomplete="off"
		spellcheck="false"
	/>
	<button
		type="submit"
		class="cursor-pointer rounded-[9px] border border-violet/40 bg-violet/10 px-3.5 py-3.5 text-[10.5px] font-bold tracking-[0.16em] text-[#d9c8ff] disabled:cursor-wait disabled:opacity-45"
		disabled={verifying || !signature.trim()}
	>
		{verifying ? 'CHECKING…' : 'VERIFY'}
	</button>
</form>
