# UPUPGO

Call SOL up or down. Five seconds later, it either doubled or it didn't.

A centralized, instant-settlement prediction game on Solana. No smart contract. Demo mode
needs no wallet and no funds.

![UPUPGO](static/og.png)

## Stack

- **SvelteKit 3 + Svelte 5 (runes)** on **Cloudflare Workers**
- **Cloudflare D1** (SQLite) for balances, rounds, deposits, withdrawals, sessions/nonces
- **Solana** wallet adapters (Phantom, Solflare) via
  `@solana/wallet-adapter-*` + `@solana/web3.js`
- **Binance 1-second klines** as the time-indexed SOL/USDT price feed
- **lightweight-charts** for the live chart
- Self-hosted **Orbitron** type, WebP faces, Ogg Opus audio
- PWA manifest, service worker, OpenGraph image

## How a round works

1. The client posts a direction (`up` or `down`) to `POST /api/play`.
2. The server snapshots `start_ts` and resolves `start_price` from the 1-second candle feed.
3. The server debits `stake + fee` from the player's balance in one atomic D1 batch and stores the round.
4. At `end_ts + 2s`, the client asks for the result. The server resolves `end_price` for the recorded
   timestamp, settles **once**, and credits `2x stake` on a win.
5. A flat price is a loss for both sides. The round does not pay out without a strict move.

No client-provided prices, times, amounts, or outcomes are trusted. The wager and fee come from
environment variables.

Wagers are fixed at **0.1 SOL** and the entry fee is **1%** by default. Both are configurable.

## Local development

```sh
npm install
cp .dev.vars.example .dev.vars

# Optional: generate a treasury/admin keypair for local testing
npm run wallet:new

npm run db:migrate
npm run dev
```

Open http://localhost:5173. **Demo** works immediately. Fill `.dev.vars` with the generated
`TREASURY_ADDRESS`, `TREASURY_PRIVATE_KEY`, and `ADMIN_WALLET` to try live mode locally.

Live play is disabled unless the treasury can cover all player balances, pending payouts, and the
configured buffer. Fund the treasury or lower `SOLVENCY_BUFFER_LAMPORTS` for local testing.

### Local D1

`npm run db:migrate` applies `migrations/0001_init.sql` to the local D1 database used by
`vite dev` (through the Cloudflare platform proxy). The runtime also bootstraps a missing schema,
so a fresh instance still renders before migrations are run.

## Environment

Non-secret defaults live in `wrangler.jsonc` under `vars`. Secrets belong in `.dev.vars` locally and
`wrangler secret put` in production.

| Name                       | Default         | Notes                                                          |
| -------------------------- | --------------- | -------------------------------------------------------------- |
| `SOLANA_NETWORK`           | `mainnet`       | `mainnet`, `testnet`, or `localnet`                            |
| `GAME_DURATION_SECONDS`    | `5`             | Clamped 1–120                                                  |
| `FEE_BPS`                  | `100`           | 1%. Clamped 0–2000                                             |
| `STAKE_LAMPORTS`           | `100000000`     | 0.1 SOL                                                        |
| `TREASURY_ADDRESS`         | —               | Deposit address; derived from the key if omitted               |
| `TREASURY_PRIVATE_KEY`     | —               | Base58 secret key or JSON byte array. Required for withdrawals |
| `ADMIN_WALLET`             | —               | Wallet address allowed into `/admin`                           |
| `AUTH_SECRET`              | dev fallback    | HMAC secret for session cookies. **Set in production**         |
| `RPC_URL`                  | network default | Server-side Solana RPC. Can contain an API key                 |
| `PUBLIC_RPC_URL`           | network default | Exposed to the browser for wallet-sent deposits                |
| `SOLVENCY_BUFFER_LAMPORTS` | `50000000`      | Extra house buffer above liabilities                           |

The admin panel warns when `AUTH_SECRET`, the treasury key, or the admin wallet is missing.

## Deposits and withdrawals

### Deposits

The deposit modal shows the treasury address, a Solana Pay QR code, an amount, and two paths:

- **Send with wallet** builds a `SystemProgram.transfer` from the connected wallet, then submits the
  signature to `POST /api/deposit`.
- **Paste signature** verifies any already-broadcast transaction, which is the fallback for deposits
  made outside the app.

The server fetches the parsed transaction, verifies it succeeded, verifies the session wallet signed
it, and sums transfers from that wallet to the treasury. The `deposits.signature` primary key and a
ledger entry make crediting idempotent. Deposits from another wallet are not credited—by design.

### Withdrawals

`POST /api/withdraw` debits the internal balance, broadcasts a transfer from the treasury key, and
records the signature. A broadcast failure is refunded. A confirmation timeout is **not** refunded,
because the transaction may still land; the admin can reconcile it.

## Admin panel

`/admin` is gated by a signed message from `ADMIN_WALLET`. It shows:

- live/disabled status, pause/resume
- treasury balance, player liabilities, pending payout exposure, buffer, and surplus
- signing-key presence and key/address match
- players, rounds, wagers, fees, payouts, house net, deposits, withdrawals
- recent rounds, deposits, and withdrawals

When the treasury cannot cover liabilities, live play is disabled for everyone. Demo mode remains
available.

## Price feed

`src/lib/server/price.ts` requests `SOLUSDT` 1-second klines from Binance's public market-data
endpoint (`data-api.binance.vision`), falling back to `api.binance.com`. `getPriceAt(timestamp)`
uses the close of the last completed 1-second candle strictly before the boundary, making every
settlement replayable from stored timestamps. The round records the timestamp and resolved price.

The chart also accepts Binance's 1-second WebSocket stream in the browser. If it is blocked, it falls
back to polling the server proxy, which is edge-cached for one second. If a feed is unavailable for
three minutes after a round ends, the round is voided and the stake plus fee are refunded.

## Assets

Raw art and audio are read from sibling folders at build time:

- `../upupgo-gallery` (images; `../upupgo-assets` also works via `ASSET_DIR`)
- `../upupgo-sounds` (music/stingers)

```sh
npm run assets
```

This crops circular WebP faces, encodes Ogg Opus audio, and generates the logo, PWA icons, and
`static/og.png` with Playwright. Override the sources with `ASSET_DIR` / `SOUND_DIR`.

## Deploying to Cloudflare

1. Create the D1 database:
   ```sh
   npx wrangler d1 create upupgo-db
   ```
2. Put the returned `database_id` into `wrangler.jsonc` (the committed UUID is a local placeholder).
3. Apply migrations:
   ```sh
   npm run db:migrate:remote
   ```
4. Set secrets:
   ```sh
   npx wrangler secret put AUTH_SECRET
   npx wrangler secret put ADMIN_WALLET
   npx wrangler secret put TREASURY_ADDRESS
   npx wrangler secret put TREASURY_PRIVATE_KEY
   npx wrangler secret put RPC_URL
   ```
5. Deploy:
   ```sh
   npm run build
   npx wrangler deploy
   ```

Set `SOLANA_NETWORK` to `mainnet`, `testnet`, or `localnet` in `wrangler.jsonc` (or the dashboard)
before deploying. Test with small amounts on testnet first.

Workers Builds must use the same npm major as the committed `package-lock.json`, otherwise its
`npm ci` step rejects the lockfile. `packageManager` in `package.json` pins the build npm
(Cloudflare's default is npm 10). If you bump the local npm, bump that field in the same commit.

## Scripts

| Script               | Purpose                                              |
| -------------------- | ---------------------------------------------------- |
| `npm run dev`        | Vite + Cloudflare platform proxy (D1, env)           |
| `npm run build`      | Regenerate Worker binding types and build the Worker |
| `npm run preview`    | Run the built Worker locally with Wrangler           |
| `npm run check`      | Regenerate types + Svelte/TS diagnostics             |
| `npm run lint`       | Prettier check + ESLint                              |
| `npm run test`       | Vitest + Playwright                                  |
| `npm run db:migrate` | Apply D1 migrations locally                          |
| `npm run assets`     | Rebuild static art, icons, and audio                 |
| `npm run wallet:new` | Generate a base58 treasury/admin keypair             |

## Security notes

- This is custodial. Player balances live in D1; the treasury hot wallet is the backing reserve.
- Never commit `.dev.vars`, treasury keys, or RPC API keys. Use Cloudflare secrets.
- `AUTH_SECRET` must be a long random value in production. The fallback is for local development.
- Sessions are HMAC-signed HttpOnly cookies. Login nonces are single-use and expire in five minutes.
- The app trusts the configured RPC and price feed. Use dedicated endpoints in production.
  Some public Solana RPC endpoints block Cloudflare egress IPs; the mainnet public endpoint is
  one of them. Configure `RPC_URL` (and `PUBLIC_RPC_URL`) with a provider such as Helius or
  QuickNode before enabling live play. When RPC balance checks fail, live play is disabled but demo
  mode continues to work.
- Payouts are not guaranteed if the house wallet is drained; the game fails closed when solvency
  checks fail.
