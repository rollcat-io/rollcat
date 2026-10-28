<script lang="ts">
	import { formatSol, parseSolToLamports } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Modal from './Modal.svelte';

	const { auth, game } = useGameContext();

	let amount = $state('1');
	let pastedSignature = $state('');
	let qrDataUrl = $state<string | null>(null);
	let busy = $state(false);
	let verifying = $state(false);
	let error = $state<string | null>(null);
	let success = $state<string | null>(null);
	let copied = $state(false);

	const address = $derived(game.config?.treasuryAddress ?? '');
	const parsed = $derived(parseSolToLamports(amount));
	const uri = $derived(
		address && parsed && parsed > 0
			? `solana:${address}?amount=${formatSol(parsed, 9)}&label=UPUPGO&message=Deposit`
			: ''
	);

	$effect(() => {
		const value = uri;
		if (!value) {
			qrDataUrl = null;
			return;
		}
		let cancelled = false;
		import('qrcode')
			.then((module) =>
				module.default.toDataURL(value, {
					width: 260,
					margin: 1,
					errorCorrectionLevel: 'M',
					color: { dark: '#05030c', light: '#f2ffff' }
				})
			)
			.then((url) => {
				if (!cancelled) qrDataUrl = url;
			})
			.catch(() => {
				if (!cancelled) qrDataUrl = null;
			});
		return () => {
			cancelled = true;
		};
	});

	async function copyAddress(): Promise<void> {
		if (!address) return;
		try {
			await navigator.clipboard.writeText(address);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			error = 'Could not copy the address';
		}
	}

	async function verify(signature: string, attempts = 1): Promise<boolean> {
		for (let attempt = 0; attempt < attempts; attempt += 1) {
			const response = await fetch('/api/deposit', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ signature })
			});
			const data = (await response.json()) as {
				lamports?: number;
				balanceLamports?: number;
				alreadyCredited?: boolean;
				error?: string;
			};
			if (response.ok) {
				if (typeof data.balanceLamports === 'number') auth.updateBalance(data.balanceLamports);
				success = data.alreadyCredited
					? 'ALREADY CREDITED'
					: `CREDITED ${formatSol(data.lamports ?? 0)} SOL`;
				pastedSignature = '';
				return true;
			}
			if (response.status === 404 && attempt < attempts - 1) {
				await new Promise((resolve) => setTimeout(resolve, 1600));
				continue;
			}
			throw new Error(data.error ?? 'Verification failed');
		}
		return false;
	}

	async function verifyPasted(): Promise<void> {
		if (!pastedSignature.trim()) {
			error = 'Paste a transaction signature first';
			return;
		}
		error = null;
		success = null;
		verifying = true;
		try {
			await verify(pastedSignature.trim(), 4);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Verification failed';
		} finally {
			verifying = false;
		}
	}

	async function sendWithWallet(): Promise<void> {
		error = null;
		success = null;
		const adapter = auth.getSigningAdapter();
		if (!adapter || !adapter.publicKey) {
			error = 'Reconnect your wallet from the top bar to send directly.';
			return;
		}
		if (!parsed || parsed <= 0) {
			error = 'Enter a valid amount';
			return;
		}
		if (!address) {
			error = 'Deposits are unavailable';
			return;
		}
		busy = true;
		try {
			const { Connection, PublicKey, SystemProgram, Transaction } = await import('@solana/web3.js');
			const connection = new Connection(game.config!.publicRpcUrl, 'confirmed');
			const transaction = new Transaction().add(
				SystemProgram.transfer({
					fromPubkey: adapter.publicKey,
					toPubkey: new PublicKey(address),
					lamports: parsed
				})
			);
			transaction.feePayer = adapter.publicKey;
			const txSignature = await adapter.sendTransaction(transaction, connection);
			success = 'TRANSACTION SENT — WAITING FOR CONFIRMATION';
			verifying = true;
			await verify(txSignature, 12);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Deposit failed';
		} finally {
			busy = false;
			verifying = false;
		}
	}
</script>

<Modal title="DEPOSIT SOL" onclose={() => (game.depositOpen = false)} wide>
	{#if !address}
		<div class="p-5 text-center text-[11px] text-muted">
			Deposits are not configured on this deployment.
		</div>
	{:else}
		<div class="grid grid-cols-[190px_1fr] gap-[18px] max-[560px]:grid-cols-1">
			<div class="flex flex-col gap-2.5 max-[560px]:items-center">
				<div
					class="grid aspect-square place-items-center overflow-hidden rounded-xl border border-ice/[0.22] bg-[#06030f] p-2 max-[560px]:w-[170px]"
				>
					{#if qrDataUrl}
						<img class="size-full rounded-md" src={qrDataUrl} alt="Solana deposit QR code" />
					{:else}
						<div
							class="size-full rounded-md bg-[repeating-linear-gradient(45deg,rgba(34,232,255,0.06)_0_8px,transparent_8px_16px)]"
						></div>
					{/if}
				</div>
				<label
					class="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-[7px] text-[8px] tracking-[0.18em] text-muted max-[560px]:w-[170px]"
				>
					<span>AMOUNT</span>
					<input
						class="min-w-0 flex-1 border-0 bg-transparent text-right font-display text-sm text-[#f1f4ff] outline-none"
						bind:value={amount}
						inputmode="decimal"
						autocomplete="off"
					/>
					<span class="text-[8px] text-muted">SOL</span>
				</label>
				{#if uri}
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						class="p-[5px] text-center text-[8px] tracking-[0.18em] text-ice no-underline"
						href={uri}>OPEN IN WALLET</a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/if}
			</div>

			<div class="flex min-w-0 flex-col gap-[9px]">
				<div class="text-[8px] tracking-[0.22em] text-muted">TREASURY ADDRESS</div>
				<button
					type="button"
					class="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-white/[0.09] bg-white/[0.025] px-2.5 py-[9px] text-left font-mono text-[10px] [overflow-wrap:anywhere] text-[#dfe4ff]"
					onclick={copyAddress}
					title="Copy address"
				>
					<span class="flex-1">{address}</span>
					<span class="flex-none text-[8px] tracking-[0.14em] text-neon"
						>{copied ? 'COPIED' : 'COPY'}</span
					>
				</button>
				<p class="m-0 text-[9px] leading-[1.5] text-muted">
					Scan the code or send SOL to this address from the wallet you logged in with.
				</p>

				{#if auth.getSigningAdapter()}
					<button
						type="button"
						class="mt-auto cursor-pointer rounded-[9px] border border-neon/45 bg-neon/10 px-3 py-[11px] text-[9px] font-bold tracking-[0.16em] text-neon hover:enabled:bg-neon/15 disabled:cursor-wait disabled:opacity-45"
						onclick={sendWithWallet}
						disabled={busy || verifying}
					>
						{busy || verifying ? 'WAITING…' : 'SEND WITH WALLET'}
					</button>
				{/if}
			</div>
		</div>

		<div
			class="mt-[18px] mb-2.5 flex items-center gap-2.5 text-[8px] tracking-[0.2em] text-muted before:h-px before:flex-1 before:bg-white/[0.07] before:content-[''] after:h-px after:flex-1 after:bg-white/[0.07] after:content-['']"
		>
			<span>ALREADY SENT?</span>
		</div>

		<form
			class="flex gap-2"
			onsubmit={(event) => {
				event.preventDefault();
				void verifyPasted();
			}}
		>
			<input
				class="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.02] p-2.5 font-mono text-[10px] text-[#edf0ff] outline-none focus:border-ice/40"
				bind:value={pastedSignature}
				placeholder="Paste transaction signature"
				autocomplete="off"
				spellcheck="false"
			/>
			<button
				type="submit"
				class="cursor-pointer rounded-[9px] border border-violet/40 bg-violet/10 px-3 py-[11px] text-[9px] font-bold tracking-[0.16em] text-[#d9c8ff] disabled:cursor-wait disabled:opacity-45"
				disabled={verifying || !pastedSignature.trim()}
			>
				{verifying ? 'CHECKING…' : 'VERIFY'}
			</button>
		</form>

		{#if error}
			<div
				class="mt-3 rounded-lg border border-hot/30 bg-hot/10 px-2.5 py-[9px] text-[9.5px] leading-[1.45] text-[#ffd4e6]"
				role="alert"
			>
				{error}
			</div>
		{/if}
		{#if success}
			<div
				class="mt-3 rounded-lg border border-neon/30 bg-neon/10 px-2.5 py-[9px] text-[9.5px] leading-[1.45] text-[#c9ffec]"
				role="status"
			>
				{success}
			</div>
		{/if}
	{/if}
</Modal>
