# Brainrot up down crypto prediction game

- Predict whether SOL goes up or down in the next 5 seconds (configurable by env variable)
- No entry fee to play.
- Money double if correct prediction. Money lost if wrong. Lose even if price does not change.

## Architecture

- Pure centralized server, no smart contract.
- The deposit asset is native SOL. Bets resolve against the SOL price feed.
- Deposit to centralized wallet whose private key is stored in server. When acknowledged, credit balance to DB.
- Amounts are stored and wagered in lamports (9 decimals).
- Games should be instant

### Approaches for tracking deposits

Polling free check seems to be the most simple

- TX opens to deposit ETH.
- Server checks TX, then performs update.
- But we might need a page where users can paste TX in case it doesn't get tracked.
- Balances sent via smart contract call won't get tracked. But we are alright.

Alternative

- Some listener service to track balances.

I am leaning on the first option. So we can run without cron or background jobs. Cloudlflare pages can handle the app serverlessly.

## Admin panel

- Show stats to admin. Gated page. Use crypto wallet auth.

## Leaderboard

Display top winners and losers on top left, with generated handles and DiceBear avatars. A moving
breaking-news ticker along the bottom shows recent settled rolls. When a roll settles, a news-style
overlay slams in over the ticker for a few seconds (`LAST_GAME_OVERLAY_SECONDS`) and is replaced by
the next settled roll. The top strip shows online visitors, house PnL, available winnings, win rate,
the latest up/down/side badges, and the settled-round split.

## Tech stack

- Rust + Axum + async-graphql backend, PostgreSQL via sqlx (exact NUMERIC amounts)
- SvelteKit frontend, split from the API and usable as a static/SSR client
- Solana
- Log in by signing message in wallet
- Use pyth, coinbase or some reliable price feed with time based lookup. We also need timestamp based verification. For each game, the start and end time should be recorded. For a time T, this pricing API should return the price at that point. Since a game lasts for 5 seconds, we want data for small ticks.
- Use lightweight charting library.
- The Rust server owns the single Binance 1-second kline WebSocket and keeps only finalized candles. A round starts on the next finalized candle boundary with a short `STARTING ROUND` lead-in, and settles on the exact end candle, so the chart markers and the settlement price always match. The server fans those candles out to clients over a GraphQL subscription; the browser never talks to Binance.
- The social proof feed (leaderboard, recent rolls, online count, house PnL, available winnings) is pushed over the same GraphQL subscription socket. One server task refreshes it for all clients, so the browser does not poll.
- A live round is also a subscription: the server drives settlement at the end candle and pushes the final game state, so the browser does not poll `game(id)`.
- Latest solana wallet adapter and solana client SDK
- Network: mainnet, testnet, localnet set using env variable.

## Design

- Minimal UI
  - SOL chart in the centre. Highly zoomed in because we track 5 second intervals.
  - A circular cat dial at the bottom centre, overlaid on the chart. Drag it up to call UP, down to call DOWN (mouse, touch, or arrow keys).
  - SOL balance shown in an oval thought balloon at the cat dial's upper right

- Continuous game loop. Win or loss will display a game style announcement but it will not interrupt the flow by showing a blocking popup.

- DO NOT ADD marketing tickers, unnecessary text or rules. The top strip is reserved for live
  game stats. Keep the "demo" vs "login" selector at the bottom on the chart. Demo mode- play without logging in or wagering. Start with some balance, track this balance in memory.

- No amount selector. Fixed wager in SOL only.

- Get assets from ../upupgo-assets. Convert to webp and resize as necessary.
- Get music and sounds from ../upupgo-sounds. Optimize size and convert to ogg as necessary.
  - graf money plays in the background by default. Have a music off option in the top.
  - Win and loss sounds; the ICU cutscene replaces the loss stinger with a scream
- When a bet is placed, the cat dial spins for the length of the round. It holds on the first frame while idle and returns to that frame when the round settles.
- Wojak reactions sit in the empty runway to the right of the newest candle, scaled up so they read as a spectator watching the chart.
  - If bet goes in desired direction: happy wojak, pepe etc
  - If goes in opposite direction: show sad wojak, bogdanoff etc.
  - Speech bubble carries the reaction; winning faces bob, losing faces shiver.
- A loss has a `CUTSCENE_CHANCE` percent chance (default 30; `0` disables) of cutting away instead of showing the normal loss. Seven losing events rotate through a shuffled bag, so none repeats until every other event has played. The ICU scene zooms the game into the bedside monitor of a hospital Wojak, where the live chart keeps running as his heartbeat. The winning-son scene zooms into the blank monitor from the "are ya winning, son?" meme while dad waits in the doorway; on portrait screens the art stacks above a larger monitor panel. The ghost scene cracks the live screen first, pulls the camera back to a laptop, then lets the ghost girl climb out of the display as the horror scream lands. The ooga-booga scene opens on a "202000 BC" title card and drops the live game into the moon of a caveman dream while its ten-second chant plays from the first frame. The ourlana scene pulls back from the chart to a Politburo broadcast panel hung over a propaganda portrait of Toly and the communist fathers, with a cropped Soviet anthem and a hammer-and-sickle seal; portrait screens stack the portrait above the panel. The dubai scene overlays the Burj Khalifa at night with a row of thick candlesticks that traces the tower's stepped silhouette without hiding it. Green candles climb the left outline to the spire and red candles fall down the right, with a clear margin around the building so the tower stays visible as the habibi-come-to-dubai stinger plays. The stop-it-bro easter egg never zooms out: the live chart stays in place while the cat dial tears loose from the dock, parks across the screen with its bubble changed to "stop it bro", and darts to the farthest corner whenever the cursor reaches for it before it settles back into the dock. All scenes auto-dismiss or tap away, the triggering loss plays that scene's stinger instead of the normal loss sound, and the background music pauses while a cutscene is on screen and resumes when it closes. Each scene can be kept out of the rotation with `CUTSCENE_ICU_ENABLED`, `CUTSCENE_WINNING_SON_ENABLED`, `CUTSCENE_GHOST_TV_ENABLED`, `CUTSCENE_OOGA_BOOGA_ENABLED`, `CUTSCENE_OURLANA_ENABLED`, `CUTSCENE_DUBAI_ENABLED`, or `CUTSCENE_STOP_IT_BRO_ENABLED`.

- Theme: retro futuristic neon.

- Generate logo, sharing images for opengraph.xyz and PWA.

```
----------------------
                30 SOL
----------------------

leader
board
1.
2.

      /----\
     /      |
  ---       |
            |
            | ______

      SOL/USD chart          (wojak reaction)

        (  cat  )
        drag ↑ / ↓
---------------------
```

## Economics

- Disable game if insufficient balance on admin for payout.
- If admin lacks payout balance after a game ends, the player gets nothing. Payout is not guaranteed.
