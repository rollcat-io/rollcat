# Brainrot up down crypto prediction game

- Predict whether SOL goes up or down in the next 5 seconds (configurable by env variable)
- 1% entry fee to play (bps fee configurable by env variable)
- Money double if correct prediction. Money lost if wrong.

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

I am leaning oon the first option.

## Admin panel

- Show stats to admin. Gated page. Use crypto wallet auth.


## Leaderboard page

Display top winners and losers.

## Tech stack

- Sqlite and sqlx
- Solana
- Log in by signing message in wallet
- Use pyth or some reliable price feed with time based lookup. We also need timestamp based verification. For each game, the start and end time should be recorded. For a time T, this pricing API should return the price at that point.
- Use lightweight charting library.
- Latest solana wallet adapter and solana client SDK
- Network: mainnet, testnet, localnet set using env variable.

## Design

- Degen brainrot theme.
- Keep controls and navigation minimal.
- Tinder like UI
  - Swipe left: bearish (down), shipe right: bullish (up)
  - Balance displayed at top
- Degen theme- pepe, wojak, bogdanoff, soyjak. Show smirking wojak, crying wojak, bogdanoff etc whenever user wins or loses.
- Display a wojak / pepe face inside the price chart, on the "head" of the chart. If price goes in the direction of the bet, it becomes happy. If it goes in the opposite direction, sad face.
- Download these assets from internet and edit as necessary.
- Degen music- money by graff in background. OHHHHH meme for winning and https://www.myinstants.com/en/instant/man-screaming-71960/ for losing.
- Generate logo, sharing images for opengraph.xyz and PWA.
