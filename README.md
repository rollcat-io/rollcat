# ROLLCAT

Roll with the cat. Call SOL up or down. Five seconds later, it either doubled or it didn't.

A centralized, instant-settlement prediction game on Solana, themed as a rolling cat coin. No smart
contract. Demo mode needs no wallet and no funds.

## Architecture

The app is split into two deployables that talk over GraphQL:

```mermaid
flowchart LR
    Browser[SvelteKit browser app] -->|same-origin /api/graphql| BFF[SvelteKit server with HttpOnly token cookie]
    BFF -->|POST /graphql with Bearer token| API[Rust Axum API]
    Browser -->|/graphql/ws candle subscription| API
    API -->|sqlx| PG[(PostgreSQL)]
    API -->|JSON-RPC| Solana[Solana RPC]
    API -->|single 1s kline websocket| Binance[Binance]
    Programmatic[Programmatic clients] -->|POST /graphql| API
```

- `client/` — SvelteKit 3 + Svelte 5 (runes), Tailwind, `lightweight-charts`, Wallet Standard.
  Its server routes are a small BFF: they keep the API token in an HttpOnly cookie and proxy
  GraphQL queries and mutations. A single client WebSocket multiplexes the live candle and social
  feed subscriptions, so the chart never talks to Binance and the social strip never polls. The
  client can be hosted on Node (same EC2 instance) or Cloudflare.
- `server/` — Rust + Axum + `async-graphql` + `sqlx`. All game, wallet, deposit, withdrawal, admin,
  and price-feed logic lives here. It owns the only Binance websocket and fans finalized candles
  out to every connected client over GraphQL subscriptions. This is the only component that talks
  to Postgres, Solana, and Binance.
- PostgreSQL stores balances as exact `NUMERIC(39, 0)` lamports. On-chain `u64` values and their
  sums cannot overflow, and the GraphQL `Amount` scalar serializes them as decimal strings.

Both sides are workspaces: npm workspaces for `client/` and a Cargo workspace for `server/`.

## How a round works

1. The client sends `play(direction: up | down)` to the GraphQL API.
2. The server picks the next whole-second candle boundary that is at least 300 ms away and waits
   for that candle to finalize. Its close becomes `start_price`, so the entry price is never a
   forming candle. The client shows `STARTING ROUND` during this short lead-in.
3. The server debits the fixed stake and inserts the round in one Postgres transaction. A partial
   unique index allows only one pending round per player.
4. Shortly after `end_ts`, the client asks for the result (`game(id)`). The server takes the finalized
   close of the exact candle that ends at `end_ts`, settles **once**, and credits `2x stake` on a
   win. Settlement locks the round row, and a ledger entry keyed by round id makes the credit
   idempotent.
5. A flat price is a loss for both sides. The round does not pay out without a strict move.
6. If the feed stays unavailable for three minutes after a round ends, the round is voided and the
   stake is refunded.

No client-provided prices, times, amounts, or outcomes are trusted. The wager is configured on the
server. Wagers and balances are denominated in **native SOL** (lamports); rounds resolve against the
**SOL/USD** price feed.

## Local development

Requirements: Node.js 22.17+, Rust 1.89+, PostgreSQL 15+.

```sh
# 1. Database

# For one time run
brew services run postgresql

# Set as service
brew services start postgresql

createdb rollcat
cp server/.env.example server/.env      # edit DATABASE_URL
cp client/.env.example client/.env      # GRAPHQL_URL

# 2. API (runs migrations automatically on boot)
cargo run -p rollcat-server

# 3. Client (separate terminal)
npm install
npm run dev
```

Open http://localhost:5173. Set `DEMO_MODE=true` on the client to play without a wallet or funds.
Fill `server/.env` with a treasury key and `ADMIN_WALLET` to try live mode locally. The API exposes
GraphiQL at http://localhost:8080/graphql and the SDL at http://localhost:8080/schema.graphql.

Set `DEMO_MODE=true` on the client to ship a demo-only game: the page starts in demo mode, never
shows wallet login, deposits, withdrawals, or the demo selector, and the admin route redirects home.
Live builds (`DEMO_MODE=false`) do not expose demo play at all. The Rust API is still required for
the price feed: the browser reads history from its `market` query and live candles from its GraphQL
subscription.

Live play is disabled unless the treasury can cover all player balances, pending payouts, and the
configured buffer. Deposits and live play are also disabled if `TREASURY_PRIVATE_KEY` is missing or
does not match `TREASURY_ADDRESS`, because players could otherwise fund an account that can never
be withdrawn.

### Useful commands

| Command                 | Purpose                                          |
| ----------------------- | ------------------------------------------------ |
| `npm run dev`           | SvelteKit dev server                             |
| `npm run build`         | Build the client (Node adapter by default)       |
| `npm run check`         | Svelte/TypeScript diagnostics                    |
| `npm run lint`          | Prettier + ESLint                                |
| `npm run test`          | Vitest + Playwright (needs the API and Postgres) |
| `npm run server:dev`    | Run the Rust API                                 |
| `npm run server:test`   | Rust unit tests                                  |
| `npm run server:clippy` | Clippy with warnings denied                      |
| `npm run server:fmt`    | Format Rust code                                 |
| `npm run assets`        | Rebuild static art, icons, and audio             |
| `npm run wallet:new`    | Generate a base58 treasury/admin keypair         |

## GraphQL API

The API is deliberately usable without the bundled client.

- `POST /graphql` — queries and mutations.
- `GET /graphql` — GraphiQL explorer.
- `GET /graphql/ws` — GraphQL subscriptions over `graphql-transport-ws` (or the legacy
  `graphql-ws` protocol). The server pushes finalized one-second candles from its single upstream
  Binance websocket.
- `GET /schema.graphql` — current SDL.
- `GET /avatars/{id}` — content-addressed player avatars, served with immutable caching.
- `GET /healthz` — liveness probe.
- Auth: `Authorization: Bearer <token>`. Obtain a token with the wallet login mutations:

```graphql
mutation {
	loginChallenge(wallet: "<base58 solana address>") {
		nonce
		message
	}
}

mutation {
	login(wallet: "<address>", nonce: "<nonce>", signature: "<base64 ed25519 signature>") {
		token
		user {
			wallet
			balance
		}
		isAdmin
	}
}
```

The message is one-time and expires in five minutes. Sign it with the wallet, then send the token on
subsequent requests:

```sh
curl -s http://localhost:8080/graphql \
  -H 'content-type: application/json' \
  -H 'authorization: Bearer <token>' \
  -d '{"query":"{ me { user { balance gamesPlayed } } }"}'
```

Amounts are decimal strings in lamports (`"1000000000"` is 1 SOL at 9 decimals). The API and
Postgres keep full precision; browser code converts them to JS numbers for gameplay arithmetic.
GraphQL errors carry a machine-readable `extensions.code` (`UNAUTHENTICATED`, `CONFLICT`, `FORBIDDEN`,
`SERVICE_UNAVAILABLE`, …). A play conflict also carries `extensions.gameId`; a disabled game carries
`extensions.reason` (`paused`, `treasury_unconfigured`, `treasury_low`, `rpc_unavailable`).

### Main operations

Queries: `config`, `me`, `leaderboard`, `recentGames`, `rollStats`, `onlineCount`, `housePnl`,
`winningsAvailable`, `market`, `pendingGame`, `game(id)`, `adminOverview`, `serverInfo`, `health`.

Subscriptions:

- `candles { time open high low close volume }` emits each finalized candle. This is the chart's
  only live price source.
- `socialFeed { rollStats recentGames leaderboard onlineCount housePnl winningsAvailable }` pushes
  the social proof feed. One server task refreshes the snapshot for every subscriber, so the client
  no longer polls the leaderboard or social feed.
- `game(id: ID!, token: String!)` drives one live round to settlement and pushes the pending and
  final `GameStateResult`. The per-game `subscriptionToken` is returned by the authenticated
  `play`, `pendingGame`, and `game` responses, so the websocket itself needs no session token.

Every account starts with a generated gfycat-style handle (`NobleOtter`) and a DiceBear croodles
avatar. Players can rename themselves and upload a custom profile picture from the account menu.
Uploads are converted in the browser to a square image no larger than 256px and 128 KiB, encoded
as whichever of WEBP, JPEG, or PNG is smallest. The API validates the final format, dimensions, and
size before storing it. Avatars are served from `GET /avatars/{id}`.
`updateProfile(name, avatar)` takes a data URI to replace the picture, an empty string to clear it,
or `null` to keep the current one. Both the handle and picture appear on the leaderboard, ticker,
and chart. The client shows online presence, house PnL, available winnings, the win rate, recent
up/down/side rolls, and the settled-round split in the top bar, a moving breaking-news ticker along
the bottom, and other players' bets on the chart while rounds are open.

Mutations: `loginChallenge`, `login`, `guest`, `linkWallet`, `updateProfile`, `play`,
`verifyDeposit`, `withdraw`, `reconcileWithdrawal`, `createGiftInvite`, `setGameEnabled`,
`setWithdrawFeeBps`, `setReferralFeeBps`, `heartbeat`. `login` and `guest` accept both
`referralCode` and the optional `giftCode`. Queries include `referralInfo` for the player's invite
code, referral earnings, and gift invites, plus the public `referralPreview(code, gift)` used by
invite landing pages and Open Graph cards.

## Server environment

Secrets belong in `server/.env` locally and in the process environment in production. Non-secret
defaults live in code.

| Name                      | Default         | Notes                                                                |
| ------------------------- | --------------- | -------------------------------------------------------------------- |
| `DATABASE_URL`            | —               | **Required** Postgres connection string                              |
| `BIND_ADDR`               | `0.0.0.0:8080`  | Listen address                                                       |
| `AUTH_SECRET`             | dev fallback    | HMAC secret for bearer tokens. **Set in production**                 |
| `AUTH_DOMAIN`             | `localhost`     | Domain shown in the signed login message                             |
| `SESSION_TTL_SECONDS`      | 30 days         | Bearer token lifetime                                                |
| `LOGIN_NONCE_TTL_SECONDS` | 300             | Login challenge lifetime. Clamped 60–3600; unused nonces are cleaned up |
| `SOLANA_NETWORK`          | `mainnet`       | `mainnet`, `devnet`, `testnet`, or `localnet`                        |
| `RPC_URL`                 | network default | Server-side Solana RPC. Can contain an API key                       |
| `PUBLIC_RPC_URL`          | network default | Exposed to the browser for wallet-sent deposits                      |
| `GAME_DURATION_SECONDS`   | `5`             | Clamped 1–120                                                        |
| `STAKE_AMOUNT`            | 1 SOL           | Fixed stake per round. `0.1` is SOL; a bare integer is lamports      |
| `MIN_WITHDRAW_AMOUNT`     | 1 SOL           | Smallest withdrawal. `0.1` is SOL; a bare integer is lamports        |
| `WITHDRAW_FEE_BPS`        | `500`           | Initial fee seeded on first boot; admins change the live value. Clamped 0–10000 |
| `WITHDRAW_FEE_AMOUNT`     | 0.01 SOL        | Minimum fee deducted from each withdrawal. `0.01` is SOL; `0` removes it |
| `REFERRAL_FEE_BPS`        | `200`           | Initial referrer share of losing stakes, seeded on first boot; admins change the live value |
| `TREASURY_ADDRESS`        | —               | Deposit address; derived from the key if omitted                     |
| `TREASURY_PRIVATE_KEY`    | —               | Base58 secret key or JSON byte array. Required for live play, deposits, and withdrawals; must match `TREASURY_ADDRESS` |
| `ADMIN_WALLET`            | —               | Wallet address allowed into the admin API                            |
| `SOLVENCY_BUFFER_AMOUNT`  | `0`             | Extra house buffer above liabilities, in lamports                    |
| `CORS_ORIGINS`            | none            | Comma-separated browser-origin allowlist. Empty sends no CORS headers; the BFF is server-side |
| `MAX_DEPOSIT_AGE_SECONDS` | `604800`        | Deposits older than this are rejected                                |
| `REQUEST_TIMEOUT_MS`      | `8000`          | Timeout for external RPC/price calls                                 |
| `PRIORITY_FEE_MICRO_LAMPORTS` | `10000`     | Priority fee per compute unit for treasury transfers. `0` disables it |

## Client environment

| Name                           | Default                         | Notes                                                                      |
| ------------------------------ | ------------------------------- | -------------------------------------------------------------------------- |
| `GRAPHQL_URL`                  | `http://127.0.0.1:8080/graphql` | Absolute URL of the Rust GraphQL API (server-side)                         |
| `GRAPHQL_WS_URL`               | same-origin `/graphql/ws`       | Absolute `ws://`/`wss://` URL of the Rust GraphQL subscription endpoint    |
| `DEMO_MODE`                    | `false`                         | Demo-only game: no wallet UI, starts in demo mode                          |
| `COOKIE_SECURE`                | auto                            | Session cookie Secure flag. Empty = Secure outside dev, optional in dev    |
| `LAST_GAME_OVERLAY_SECONDS`    | `8`                             | Seconds a newly settled roll stays pinned over the ticker; `0` disables it |
| `CUTSCENE_CHANCE`              | `30`                            | Percent chance a losing roll opens a cutscene or easter egg; `0` disables  |
| `CUTSCENE_ICU_ENABLED`         | `true`                          | Include the ICU cutscene in the rotation                                   |
| `CUTSCENE_WINNING_SON_ENABLED` | `true`                          | Include the winning-son cutscene in the rotation                           |
| `CUTSCENE_GHOST_TV_ENABLED`    | `true`                          | Include the ghost-TV cutscene in the rotation                              |
| `CUTSCENE_OOGA_BOOGA_ENABLED`  | `true`                          | Include the ooga-booga caveman cutscene in the rotation                    |
| `CUTSCENE_OURLANA_ENABLED`     | `true`                          | Include the ourlana propaganda cutscene in the rotation                    |
| `CUTSCENE_DUBAI_ENABLED`       | `true`                          | Include the Burj Khalifa dubai-pump cutscene in the rotation               |
| `CUTSCENE_STOP_IT_BRO_ENABLED` | `true`                          | Include the roaming-cat stop-it-bro easter egg in the rotation             |

The browser calls same-origin `/api/graphql` and `/api/auth/*` for account operations, plus the
public GraphQL subscription endpoint (`/graphql/ws`, or `GRAPHQL_WS_URL`) for price candles. The
bearer token never reaches client JavaScript.

## Deposits and withdrawals

### Deposits

The deposit modal shows the treasury address, a Solana Pay QR code carrying a native SOL amount,
and two paths:

- **Send with wallet** builds a System Program `transfer` from the wallet to the treasury. It signs
  through the connected Wallet Standard wallet and submits the signature to `verifyDeposit`.
- **Paste signature** verifies any already-broadcast transaction, which is the fallback for deposits
  made outside the app.

The API fetches the parsed transaction, verifies it succeeded, verifies the session wallet signed it,
and sums the System Program transfers from the session wallet to the treasury. The
`deposits.signature` primary key makes crediting idempotent. Deposits from another wallet are not
credited—by design.

### Withdrawals

`withdraw(amount, destination, requestId)` signs a native SOL transfer of the net amount from the
treasury, then debits the internal balance and records the signed wire transaction atomically, then
broadcasts it with a priority fee. The `requestId` makes retries idempotent: repeating the same
request returns the existing withdrawal instead of debiting or broadcasting twice. The row stores
`amount`, `fee`, `net`, the signature, the raw signed transaction, and `lastValidBlockHeight`.

A transaction the node rejects during preflight is refunded immediately, since it was never
forwarded. A broadcast that is still unconfirmed after a short wait is returned as `sent` and
handed to a background reconciler: it rebroadcasts the recorded wire transaction while the blockhash
is valid, confirms it once observed, and refunds it if the blockhash expires without landing. Admins
can also trigger the same reconciliation from `/admin`. This keeps the withdraw request fast while
never refunding a transaction that may still land.

## Guest accounts, referrals, and catSOL

`guest(referralCode)` creates a walletless session without writing a user row. The identity lives
in the signed session token and the client renders a deterministic handle and DiceBear croodles avatar.
The row is created on the first verified deposit or when the session claims a gift invite. Guests
can browse and connect a wallet immediately; live play requires a funded account.

A wallet login follows the same rule: no DB row or profile upload is created until the first
deposit or gift. `linkWallet` upgrades a guest token to a wallet token without touching the DB.
The first deposit creates the account with the referral attribution captured at signup.

Every player's username is their referral code. Shared links keep the inviter first:
`/r/<username>` for a plain invite and `/r/<username>/<gift>` for a gift. The gift must belong to
that inviter; the referral credit always goes to the inviter. The referrer earns the configured
share (default `REFERRAL_FEE_BPS=200`, or 2%) of a referred player's losing stake, paid in the same
currency that was lost. Accounts without a referrer pay no referral fee, so the full losing stake
stays in the house pool. Admins change the live share from `/admin`.

Gift invites are named codes created with `createGiftInvite(code, amount)` and shared as
`/r/<creator>/<code>`. The creator pays SOL and the first account that signs up with the code
receives the same amount in catSOL. Each code is single-use. catSOL is a non-withdrawable, non-giftable chip: wagers debit catSOL before SOL, and a
winning round pays the full 2x stake as withdrawable SOL. The balance bubble shows the combined
total; the withdraw modal breaks out SOL, catSOL, and referral earnings.

## Admin

`/admin` is gated by a signed message from `ADMIN_WALLET`. Admins are redirected from the game to
`/admin` and cannot start rounds. The console shows live/disabled status, pause and resume, the live
withdrawal and referral fees and their editors, treasury SOL balance, player liabilities, pending
payout exposure, buffer, surplus, signing key presence, players, rounds, wagers, payouts, house net,
ledger deltas, deposits, and withdrawals. Pausing stops new rounds, while rounds already in flight
still settle. Pending/sent withdrawals have a reconcile action that checks the recorded signature
against Solana and either confirms or refunds an expired transaction. The ledger delta cards should
both be zero when user balances match the ledger.

The corresponding API operations are the `adminOverview` query and the `setGameEnabled`,
`setWithdrawFeeBps`, and `setReferralFeeBps` mutations. Both fee mutations accept 0–10000 basis
points and take effect without a restart.

When the treasury cannot cover liabilities, live play is disabled for everyone. Pausing live play
also blocks new rounds in every build.

## Price feed

`server/src/market.rs` keeps an always-on WebSocket to Binance's `solusdt@kline_1s` stream
(`data-stream.binance.vision`, falling back to `stream.binance.com`). Only events flagged as closed
(`k.x = true`) enter the finalized-candle book, so a forming second can never become a game price.
REST klines (`data-api.binance.vision`, then `api.binance.com`) backfill history on startup and
reconnect, and fill any gaps the socket misses; REST rows are accepted only after their exchange
close time has passed.

Rounds are defined on candle boundaries. `start_ts` and `end_ts` land on whole seconds, and the
price used at each boundary is the close of the candle opened at `boundary - 1`. The database stores
that candle's open time in `start_price_ts` / `end_price_ts`, so the chart can place markers exactly
on the candle whose close decided the round. Because only finalized candles are used, the chart and
the settlement price always agree. Every round remains replayable from the stored timestamps and
prices.

The browser never opens a Binance socket. It seeds the chart from the API's `market` query and then
receives every finalized candle from the server over the `candles` GraphQL subscription. If the
subscription is down, it falls back to polling `market` until the socket reconnects. Game prices are
decided by the server's finalized-candle feed, so the chart and settlement price always agree.

## Deploying

### Rust API on EC2

```sh
cargo build --release -p rollcat-server
DATABASE_URL=postgres://... AUTH_SECRET=... ./target/release/rollcat-server
```

Migrations run at startup from `server/migrations/`. Run the binary under systemd or in a container,
point `DATABASE_URL` at RDS or a local Postgres, and set `RPC_URL` to a dedicated provider before
enabling live play. `GET /healthz` is the liveness probe.

### Client on the same EC2 instance (Node)

```sh
npm ci
npm run build -w @rollcat/client
GRAPHQL_URL=https://api.example.com/graphql node client/build
```

The Node adapter listens on `PORT` (default 3000) and `HOST` (default 0.0.0.0). Set `ORIGIN` when
behind a proxy. Route `/graphql/ws` to the Rust API with WebSocket upgrade support, or point
`GRAPHQL_WS_URL` at the API's public `wss://` endpoint.

### Client on Cloudflare

```sh
SVELTEKIT_ADAPTER=cloudflare npm run build -w @rollcat/client
```

Deploy the generated `.svelte-kit/cloudflare` output with Wrangler and set `GRAPHQL_URL` as a
Worker variable/secret. Also set the public `GRAPHQL_WS_URL` to the API's `wss://.../graphql/ws`
endpoint, since Workers cannot proxy the WebSocket upgrade. The BFF uses only `fetch` and cookies,
so it runs unchanged on Workers.

## Assets

Raw art and audio are read from sibling folders at build time:

- `../upupgo-gallery` (images; override with `ASSET_DIR`)
- `../upupgo-sounds` (music/stingers; override with `SOUND_DIR`)

```sh
npm run assets
```

This crops circular WebP faces, encodes Ogg Opus audio, and generates the logo and PWA icons.
Open Graph cards are rendered at runtime by the `/og/...` routes (see `client/src/lib/server/og`).

## Security notes

- This is custodial. Player balances live in Postgres; the treasury hot wallet is the backing reserve.
- Never commit `.env`, treasury keys, or RPC API keys. Use environment secrets in production.
- `AUTH_SECRET` must be a long random value in production. The fallback is for local development.
- Browser sessions use signed bearer tokens stored in an HttpOnly cookie by the SvelteKit BFF.
  Programmatic clients send the token as `Authorization: Bearer …`. Set `COOKIE_SECURE=true` behind
  a TLS-terminating proxy that does not expose the scheme correctly.
- Unregistered wallet and guest identities are token-only. No user row, username, or avatar is
  written until the first verified deposit or gift claim; the UI renders a deterministic handle and
  client-side avatar in the meantime.
- Withdrawals are idempotent by `requestId`. Ambiguous broadcasts remain `sent` and are reconciled
  by an admin against the recorded signature and `lastValidBlockHeight`; they are not refunded
  until the transaction is proven failed or expired.
- Browser cross-origin access to the API is closed unless `CORS_ORIGINS` lists explicit origins.
  The SvelteKit BFF calls the API server-side, and the public subscriptions do not use CORS.
- The browser's direct API connections are the GraphQL subscriptions. Candles and the social feed
  are anonymous; `game(id, token)` uses a per-game capability token issued only to the authenticated
  owner and exposes only that round and its owner's balance.
- Login nonces are single-use and expire after `LOGIN_NONCE_TTL_SECONDS` (default five minutes).
  Tokens are HMAC-SHA256 signed, and unused/expired nonces are cleaned up.
- The API trusts its configured RPC and price feed. Use dedicated endpoints in production.
  When RPC balance checks fail, live play is disabled.
- Payouts are not guaranteed if the house wallet is drained; the game fails closed when solvency
  checks fail.
