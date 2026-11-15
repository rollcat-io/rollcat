# Brainrot up down crypto prediction game

- Predict whether SOL goes up or down in the next 5 seconds (configurable by env variable)
- No entry fee to play.
- Money double if correct prediction. Money lost if wrong. Lose even if price does not change.

# Game economics redesign

## High level

- Existing user deposits act as counterparty when somebody places a bet. The protocol does not act like a counterparty.
- This way deposits act like a DeFi vault or LP pool. PnL from the prediction market goes to depositors pro rata.

## Example

- Alice deposits 100 RINU. Her balance is the counterparty to Bob's bets.
- To bet on the platform Bob first deposits 10 RINU. Total pool assets are 110 RINU.

### Win case

- Bob bets 10 and wins.
- Alice's share is 90 RINU. Bob's share is 20. Total pool assets remain unchanged.

### Lose case

- Bob bets 10 and loses.
- Alice's share is 110 RINU. Bob's share is 0. Total pool assets remain unchanged.

## Considerations

- Behavior related to share and asset management is similar to ERC 4626. However this is a centralized platform so there are no transferrable ERC20 shares. Everything remains centralized.

- There is no need to handle protocol's LP separately. The dev team will LP like everybody else in order to seed the initial funds.

## Safety

- Offsets and rounding must be implemented for safety, following best practices from DeFi.
- When calculating share price, use the SQL value and not the on-chain token balance to prevent donation attacks.


## Maths

- The vault has 2 variables
  - A: total assets in vault
  - S: total shares issued 

- Price of share = A / S

- Shares issued for deposit d = S * d / A

- Assets withdrawn when burning shares s = A * s / S

- Bootstrap case for deposit d
  - Issue shares d * 10^offset.
  - Let offset be 4. So for d = 1, shares issued = 10_000

- Deposits and withdrawals do not affect price. Proof-


```
p' = (A + Δ) / (S + S * Δ/A) = A / S
```

### Game flow

- Winning or losing does not change total assets in pool.
- On winning more shares are minted to winner. I.e. LPs lose assets while the winner gains assets.
- On losing the shares equivalent to the wagered amount are burned. I.e. LPs gain assets belonging to the loser.

### Simulation

- Let the pool initially have assets `A`, shares `S`
- Bob puts a wager `w`
- This `w` is deemed to have been withdrawn by burning shares.

```
A' = A - w

s = S * w / A
S' = S - s'
   = S(1 - w / A)
```

#### Lose case

- `w` is deemed to be added back to assets.

```
A_lose = A
S_lose =  S(1 - w / A)
```

- Interpretation: total supply of shares comes down, making shares of LPs more valuable. The player loses the wagered shares.

##### Special case: protocol fees

- Suppose the protocol takes a percentage cut `c`.
- Then issue new shares c * S * w / A to the admin account

```
S_lose_after_fees = S (1 - w * (1 - c) / A)
```

#### Win case

- The winner gets his wager doubled.
- To pay out the winning amount

```
A'' = A - 2w
S'' = S' (unchanged)
```

- Mint shares to winner equivalent to 2w

```
s = S'' * 2w / A''
  = S' * 2w / (A - 2w)
  = S(1 - w / A) * 2w / (A - 2w)
  = 2wS(A - w) / [A(A - 2w)]
```

- Final vault state

```
A_win = A (unchanged as winning 2w is addded back)
S_win = S + 2wS(A - w) / [A(A - 2w)]
```

## Engineering considerations

- Process events (deposit, withdraw, game start, game end) sequentially.
- Games must have an incrementing counter and must be settled in the same order.
- Deposits and withdrawals cannot happen when any game is running. Otherwise a winning player could withdraw his other balance so that winnings come only from others balance and not his.

### Simulation

1. Game N starts
2. Deposit and withdraw orders queue up
3. Game N concludes
4. Batch execute all deposits and orders
5. Game N + 1 starts

This is wrong- we can't have 1 game at a time

- Game N + 1 should be able to start when game N is already running. But this means processing deposits and withdrawals while a game runs. This also means that vault variables V and S change while a game runs.


#### Alt design for timing attacks

- Deposits and withdrawals should not affect A and S for active games.
- Eg if we make a deposit at time T, the worst possible delay is T + 5 if a game started exactly before the deposit was made.
- But what if a game starts at T + 1? If games keep being placed the deposit will never execute.

#### Fix 1- deposit and withdraw windows

- If a deposit is made at T, accept no new games till existing games settle and the deposit is credited.
- This creates at worst a 5 second waiting window.

#### Fix 2- impose a spread on LPs

- When there are no live bets, price = A / S
- This acts like a "fee" when LPing during high activity. Conversely it rewards early LPs with 0 spread.

```
W = Σ w_i

withdraw price = (A - W) / S    // assume every open bet wins
deposit price  = (A + W) / S    // assume every open bet loses
```

#### Fix 3- don't change anything

- Depsits and withdrawals don't affect share price anyway.
- Allow withdrawal if player is winning. This anyway simulates game theory- a player with just w deposit vs a player with (w + D) deposit should have the same expected payout. By disabling withdrawal we are incentivizing players to split LPing across multiple accounts. However this creates a free carry branch between normies and sophsticated betters.
- Option 2 sounds better. The player can withdraw mid game, but he will pay a spread equal to the amount due.

#### Fix 4- player cannot be his own counterparty

- Currently if the player has a large share in LP pool he doesn't make much on winning. His own LP is cycled back to him.
- This is breaking the game's payout equation- money double on winning. If he has a 50% share in LP pool, he effectively makes just 0.5 against a wager of 1 token.
- Solution- ignore the player's own LP for his games. This does not change the share price. His LP is deemed to be moved into an escrow, or alternatively we calculate payout against others' shares and assets only.


### Handling on chain transactions

- We need to handle on-chain and off-chain SQL state safely. The game's internal deposit system in SQL is similar to that of a centralized exchangee.

- Deposits: Wait for 10 blocks before crediting to centralized balance

- On-chain transaction events should not block the game. The game events (deposit, withdraw) that affect the active ledger only fire after confirmations. Implement state management for this.

#### Simulation

1. Deposit
  - Deposit transaction submitted
  - Acknowledge
  - Wait for 10 blocks to confirm
  - Fire deposit event to update in game balance

2. Withdraw
  - Lock out the balance. We need to lock out first to prevent exploits
  - Send withdraw tx, get soft confirmation
  - Possible outcomes- tx failed, soft confirmation, hard confirmation (after 10 blocks)
