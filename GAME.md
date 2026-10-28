# Brainrot up down crypto prediction game

- Predict whether SOL goes up or down in the next 5 seconds (configurable by env variable)
- 1% entry fee to play (bps fee configurable by env variable)
- Money double if correct prediction. Money lost if wrong. Lose even if price does not change.

## Architecture

- Pure centralized server, no smart contract.
- The deposit token is SOL.
- Deposit to centralized wallet whose private key is stored in server. When acknowledged, credit balance to DB.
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

Display top winners and losers on top left size in small font overlaid on the chart.

## Tech stack

- SQL on cloudflare
- Solana
- Log in by signing message in wallet
- Use pyth, coinbase or some reliable price feed with time based lookup. We also need timestamp based verification. For each game, the start and end time should be recorded. For a time T, this pricing API should return the price at that point. Since a game lasts for 5 seconds, we want data for small ticks.
- Use lightweight charting library.
- Latest solana wallet adapter and solana client SDK
- Network: mainnet, testnet, localnet set using env variable.

## Design

- Minimal UI
  - SOL chart in the centre. Highly zoomed in because we track 5 second intervals.
  - Up and down buttons, similar to mobile call interface overlaid on top of the chart.
  - Balance displayed at top bar

- Continuous game loop. Win or loss will display a game style announcement but it will not interrupt the flow by showing a blocking popup. 

- DO NOT ADD ticker bar, unnecessary text or rules. Instead we have a "demo" vs "login" selector at start, overlaid at the bottom on the chart. Demo mode- play without logging in or wagering. Start with some balance, track this balance in memory.

- No amount selector. Wagers of 0.1 SOL only.

- Get assets from ../upupgo-assets. Convert to webp and resize as necessary.
- Get music and sounds from ../upupgo-sounds. Optimize size and convert to ogg as necessary.
  - graf money plays in the background by default. Have a music off option in the top.
  - Win and loss sounds
- When bet is placed, replace those buttons at the bottom with a circular icon. The face changes depending on how the price is moving
  - If bet goes in desired direction: happy wojak, pepe etc
  - If goes in opposite direction: show sad wojak, bogdanoff etc.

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

      SOL/USD chart
  
 (UP)         (Down)
---------------------
```

## Economics

- Disable game if insufficient balance on admin for payout.
- If admin lacks payout balance after a game ends, the player gets nothing. Payout is not guaranteed.
