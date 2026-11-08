# ROLL INU

Roll with the cat. Call SOL up or down. Five seconds later, it either doubled or it didn't.

A centralized, instant-settlement prediction game on Solana, themed as a rolling cat coin. No smart
contract. Demo mode needs no wallet and no funds.

![ROLL INU](static/og.png)

## Stack

- **SvelteKit 3 + Svelte 5 (runes)** on **Node.js** (`@sveltejs/adapter-node`)
- **SQLite** via `better-sqlite3` for balances, rounds, deposits, withdrawals, sessions/nonces
- **Solana** via **`@solana/kit`**. Wallets are discovered through Wallet Standard
  (`@solana/kit-plugin-wallet`), so Phantom, Solflare, Backpack, and others work without per-wallet
  adapter packages.
- **Binance 1-second klines** as the time-indexed SOL/USDT price feed
- **lightweight-charts** for the live chart
- Self-hosted **Orbitron** type, WebP faces, Ogg Opus audio
- PWA manifest, service worker, OpenGraph image

## How a round works

1. The client posts a direction (`up` or `down`) to `POST /api/play`.
2. The server snapshots `start_ts` and resolves `start_price` from the 1-second candle feed.
3. The server debits the stake from the player's balance in one atomic SQLite transaction and stores the round.
4. At `end_ts + 2s`, the client asks for the result. The server resolves `end_price` for the recorded
   timestamp, settles **once**, and credits `2x stake` on a win.
5. A flat price is a loss for both sides. The round does not pay out without a strict move.

No client-provided prices, times, amounts, or outcomes are trusted. The wager comes from an
environment variable.

Wagers are paid in **$RINU** (Token-2022) and fixed at one whole token by default. Rounds still
resolve against the **SOL/USD** price feed. There is no entry fee.

## Local development

```sh
npm install
cp .env.example .env

# Optional: generate a treasury/admin keypair for local testing
npm run wallet:new

npm run dev
```

Open http://localhost:5173. **Demo** works immediately. Fill `.env` with the generated
`TREASURY_ADDRESS`, `TREASURY_PRIVATE_KEY`, and `ADMIN_WALLET` to try live mode locally.

Live play is disabled unless the treasury can cover all player balances, pending payouts, and the
configured buffer. Fund the treasury or lower `SOLVENCY_BUFFER_AMOUNT` for local testing.

### Local SQLite

The server creates the database file and bootstraps the schema on first use. It defaults to
`data/upupgo.db`. Set `DATABASE_PATH` to use a different location. `npm run db:migrate` applies the
SQL files in `migrations/` to that database if you prefer to set it up ahead of time.

## Environment

Non-secret defaults live in the code. Secrets belong in `.env` locally and in the process
environment in production. SvelteKit loads `.env` automatically in `dev`; use
`node --env-file=.env build` for a production preview that reads the same file.

| Name                     | Default          | Notes                                                           |
| ------------------------ | ---------------- | --------------------------------------------------------------- |
| `SOLANA_NETWORK`         | `mainnet`        | `mainnet`, `testnet`, or `localnet`                             |
| `GAME_DURATION_SECONDS`  | `5`              | Clamped 1–120                                                   |
| `RINU_MINT`              | —                | Token-2022 mint address. Required for live deposits/withdrawals |
| `RINU_DECIMALS`          | `6`              | Decimals of the RINU mint                                       |
| `STAKE_AMOUNT`           | `1` whole token  | Fixed stake per round, in RINU base units                       |
| `TREASURY_ADDRESS`       | —                | Deposit address; derived from the key if omitted                |
| `TREASURY_PRIVATE_KEY`   | —                | Base58 secret key or JSON byte array. Required for withdrawals  |
| `ADMIN_WALLET`           | —                | Wallet address allowed into `/admin`                            |
| `AUTH_SECRET`            | dev fallback     | HMAC secret for session cookies. **Set in production**          |
| `RPC_URL`                | network default  | Server-side Solana RPC. Can contain an API key                  |
| `PUBLIC_RPC_URL`         | network default  | Exposed to the browser for wallet-sent deposits                 |
| `SOLVENCY_BUFFER_AMOUNT` | `0`              | Extra house buffer above liabilities, in RINU base units        |
| `DATABASE_PATH`          | `data/upupgo.db` | SQLite file, relative to the working directory                  |

The admin panel warns when `AUTH_SECRET`, the treasury key, the admin wallet, or the RINU mint is
missing.

## Deposits and withdrawals

### Deposits

The deposit modal shows the treasury address, a Solana Pay QR code carrying the RINU mint, an
amount, and two paths:

- **Send with wallet** builds a Token-2022 `transferChecked` instruction from the wallet's RINU token
  account to the treasury, creating the treasury's associated token account if needed. It signs
  through the connected Wallet Standard wallet and submits the signature to `POST /api/deposit`.
- **Paste signature** verifies any already-broadcast transaction, which is the fallback for deposits
  made outside the app.

The server fetches the parsed transaction, verifies it succeeded, verifies the session wallet signed
it, and resolves the source/destination token accounts to confirm they are owned by the session
wallet and the treasury for the configured `RINU_MINT`. The credited amount comes from the observed
treasury token-account delta when the RPC exposes it, so Token-2022 transfer fees are handled. The
`deposits.signature` primary key and a ledger entry make crediting idempotent. Deposits from another
wallet are not credited—by design.

### Withdrawals

`POST /api/withdraw` debits the internal balance, broadcasts a Token-2022 transfer from the
treasury's RINU token account, and records the signature. The destination's associated token account
is created if needed; the treasury wallet pays that rent and the network fee. A broadcast failure is
refunded. A confirmation timeout is **not** refunded, because the transaction may still land; the
admin can reconcile it.

## Admin panel

`/admin` is gated by a signed message from `ADMIN_WALLET`. It shows:

- live/disabled status, pause/resume
- treasury RINU balance, player liabilities, pending payout exposure, buffer, and surplus
- signing-key presence and key/address match
- players, rounds, wagers, payouts, house net, deposits, withdrawals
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
three minutes after a round ends, the round is voided and the stake is refunded.

## Assets

Raw art and audio are read from sibling folders at build time. The folder names are legacy, but
the contents supply the cat logo and the rest of the game art:

- `../upupgo-gallery` (images; `../upupgo-assets` also works via `ASSET_DIR`)
- `../upupgo-sounds` (music/stingers)

```sh
npm run assets
```

This crops circular WebP faces, encodes Ogg Opus audio, and generates the logo, PWA icons, and
`static/og.png` with Playwright. Override the sources with `ASSET_DIR` / `SOUND_DIR`.

## Deploying to Node.js

The build produces a standalone Node server in `build/`. Node.js 22.17 or newer is required.

1. Install production dependencies and build:
   ```sh
   npm ci
   npm run build
   ```
2. Start the server with the environment variables set. Either export them or point Node at a file:
   ```sh
   DATABASE_PATH=/var/lib/roll-inu/roll-inu.db node --env-file=.env build
   ```

The server listens on `PORT` (default `3000`) and `HOST` (default `0.0.0.0`). Set `ORIGIN` when
behind a proxy if you need SvelteKit's CSRF protection to accept the public URL. Put the SQLite file
on persistent storage and back it up together with its `-wal` file, or run `sqlite3 db '.backup copy.db'`.

Set `SOLANA_NETWORK` to `mainnet`, `testnet`, or `localnet` before deploying. Test with small amounts
on testnet first.

`better-sqlite3` is a native module. `npm ci` downloads a prebuilt binary or compiles it, so the
deployment host needs a supported Node version and, when no prebuilt binary exists, a C++ toolchain.

## Scripts

| Script               | Purpose                                     |
| -------------------- | ------------------------------------------- |
| `npm run dev`        | Vite dev server                             |
| `npm run build`      | Build the Node server into `build/`         |
| `npm run preview`    | Run the built Node server locally           |
| `npm run check`      | Svelte/TS diagnostics                       |
| `npm run lint`       | Prettier check + ESLint                     |
| `npm run test`       | Vitest + Playwright                         |
| `npm run db:migrate` | Apply SQL migrations to the SQLite database |
| `npm run assets`     | Rebuild static art, icons, and audio        |
| `npm run wallet:new` | Generate a base58 treasury/admin keypair    |

## Security notes

- This is custodial. Player balances live in SQLite; the treasury hot wallet is the backing reserve.
- Never commit `.env`, treasury keys, or RPC API keys. Use environment secrets in production.
- `AUTH_SECRET` must be a long random value in production. The fallback is for local development.
- Sessions are HMAC-signed HttpOnly cookies. Login nonces are single-use and expire in five minutes.
- The app trusts the configured RPC and price feed. Use dedicated endpoints in production.
  Public Solana RPC endpoints are often rate-limited. Configure `RPC_URL` (and `PUBLIC_RPC_URL`)
  with a provider such as Helius or QuickNode before enabling live play. When RPC balance checks
  fail, live play is disabled but demo mode continues to work.
- Payouts are not guaranteed if the house wallet is drained; the game fails closed when solvency
  checks fail.
