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
		<div class="unavailable">Deposits are not configured on this deployment.</div>
	{:else}
		<div class="layout">
			<div class="qr-block">
				<div class="qr">
					{#if qrDataUrl}
						<img src={qrDataUrl} alt="Solana deposit QR code" />
					{:else}
						<div class="qr-placeholder"></div>
					{/if}
				</div>
				<label class="amount-label">
					<span>AMOUNT</span>
					<input bind:value={amount} inputmode="decimal" autocomplete="off" />
					<span class="unit">SOL</span>
				</label>
				{#if uri}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<a class="open-wallet" href={uri}>OPEN IN WALLET</a>
				{/if}
			</div>

			<div class="details">
				<div class="label">TREASURY ADDRESS</div>
				<button type="button" class="address" onclick={copyAddress} title="Copy address">
					<span>{address}</span>
					<span class="copy">{copied ? 'COPIED' : 'COPY'}</span>
				</button>
				<p class="hint">
					Scan the code or send SOL to this address from the wallet you logged in with.
				</p>

				{#if auth.getSigningAdapter()}
					<button
						type="button"
						class="primary"
						onclick={sendWithWallet}
						disabled={busy || verifying}
					>
						{busy || verifying ? 'WAITING…' : 'SEND WITH WALLET'}
					</button>
				{/if}
			</div>
		</div>

		<div class="divider"><span>ALREADY SENT?</span></div>

		<form
			class="verify-form"
			onsubmit={(event) => {
				event.preventDefault();
				void verifyPasted();
			}}
		>
			<input
				bind:value={pastedSignature}
				placeholder="Paste transaction signature"
				autocomplete="off"
				spellcheck="false"
			/>
			<button type="submit" class="secondary" disabled={verifying || !pastedSignature.trim()}>
				{verifying ? 'CHECKING…' : 'VERIFY'}
			</button>
		</form>

		{#if error}
			<div class="error" role="alert">{error}</div>
		{/if}
		{#if success}
			<div class="success" role="status">{success}</div>
		{/if}
	{/if}
</Modal>

<style>
	.unavailable {
		padding: 20px;
		text-align: center;
		color: var(--muted);
		font-size: 11px;
	}
	.layout {
		display: grid;
		grid-template-columns: 190px 1fr;
		gap: 18px;
	}
	.qr-block {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.qr {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 12px;
		border: 1px solid rgba(34, 232, 255, 0.22);
		background: #06030f;
		overflow: hidden;
		padding: 8px;
	}
	.qr img {
		width: 100%;
		height: 100%;
		border-radius: 6px;
	}
	.qr-placeholder {
		width: 100%;
		height: 100%;
		border-radius: 6px;
		background: repeating-linear-gradient(
			45deg,
			rgba(34, 232, 255, 0.06) 0 8px,
			transparent 8px 16px
		);
	}
	.amount-label {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 7px 10px;
		border-radius: 8px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(255, 255, 255, 0.02);
		font-size: 8px;
		letter-spacing: 0.18em;
		color: var(--muted);
	}
	.amount-label input {
		min-width: 0;
		flex: 1;
		border: 0;
		background: transparent;
		color: #f1f4ff;
		font-family: var(--font-display);
		font-size: 14px;
		text-align: right;
		outline: none;
	}
	.unit {
		font-size: 8px;
		color: var(--muted);
	}
	.open-wallet {
		text-align: center;
		font-size: 8px;
		letter-spacing: 0.18em;
		color: var(--ice);
		text-decoration: none;
		padding: 5px;
	}
	.details {
		display: flex;
		flex-direction: column;
		gap: 9px;
		min-width: 0;
	}
	.label {
		font-size: 8px;
		letter-spacing: 0.22em;
		color: var(--muted);
	}
	.address {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 9px 10px;
		border-radius: 8px;
		border: 1px solid rgba(255, 255, 255, 0.09);
		background: rgba(255, 255, 255, 0.025);
		color: #dfe4ff;
		cursor: pointer;
		font-family: ui-monospace, monospace;
		font-size: 10px;
		text-align: left;
		overflow-wrap: anywhere;
	}
	.address span:first-child {
		flex: 1;
	}
	.copy {
		flex: none;
		font-size: 8px;
		letter-spacing: 0.14em;
		color: var(--neon);
	}
	.hint {
		margin: 0;
		font-size: 9px;
		line-height: 1.5;
		color: var(--muted);
	}
	.primary,
	.secondary {
		padding: 11px 12px;
		border-radius: 9px;
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.16em;
		cursor: pointer;
	}
	.primary {
		border: 1px solid rgba(61, 255, 192, 0.45);
		background: rgba(61, 255, 192, 0.08);
		color: var(--neon);
		margin-top: auto;
	}
	.primary:hover:not(:disabled) {
		background: rgba(61, 255, 192, 0.14);
	}
	.primary:disabled,
	.secondary:disabled {
		opacity: 0.45;
		cursor: wait;
	}
	.secondary {
		border: 1px solid rgba(164, 92, 255, 0.4);
		background: rgba(164, 92, 255, 0.08);
		color: #d9c8ff;
	}
	.divider {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 18px 0 10px;
		color: var(--muted);
		font-size: 8px;
		letter-spacing: 0.2em;
	}
	.divider::before,
	.divider::after {
		content: '';
		height: 1px;
		flex: 1;
		background: rgba(255, 255, 255, 0.07);
	}
	.verify-form {
		display: flex;
		gap: 8px;
	}
	.verify-form input {
		flex: 1;
		min-width: 0;
		padding: 10px;
		border-radius: 8px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(255, 255, 255, 0.02);
		color: #edf0ff;
		font-family: ui-monospace, monospace;
		font-size: 10px;
		outline: none;
	}
	.verify-form input:focus {
		border-color: rgba(34, 232, 255, 0.4);
	}
	.error,
	.success {
		margin-top: 12px;
		padding: 9px 10px;
		border-radius: 8px;
		font-size: 9.5px;
		line-height: 1.45;
	}
	.error {
		border: 1px solid rgba(255, 46, 136, 0.3);
		background: rgba(255, 46, 136, 0.07);
		color: #ffd4e6;
	}
	.success {
		border: 1px solid rgba(61, 255, 192, 0.3);
		background: rgba(61, 255, 192, 0.07);
		color: #c9ffec;
	}
	@media (max-width: 560px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.qr-block {
			align-items: center;
		}
		.qr {
			width: 170px;
		}
		.amount-label {
			width: 170px;
		}
	}
</style>
