use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::amount::Amount;

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type, async_graphql::Enum,
)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "game_direction", rename_all = "lowercase")]
#[graphql(rename_items = "lowercase")]
pub enum Direction {
    Up,
    Down,
}

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type, async_graphql::Enum,
)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "game_status", rename_all = "lowercase")]
#[graphql(rename_items = "lowercase")]
pub enum GameStatus {
    Pending,
    Won,
    Lost,
    Void,
}

impl GameStatus {
    pub fn is_pending(self) -> bool {
        self == Self::Pending
    }
}

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type, async_graphql::Enum,
)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "withdrawal_status", rename_all = "lowercase")]
#[graphql(rename_items = "lowercase")]
pub enum WithdrawalStatus {
    Pending,
    Sent,
    Confirmed,
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, sqlx::Type)]
#[sqlx(type_name = "ledger_kind", rename_all = "snake_case")]
pub enum LedgerKind {
    Deposit,
    Withdraw,
    WithdrawRefund,
    Win,
    Loss,
    VoidRefund,
    Referral,
    GiftFund,
    GiftClaim,
    Stake,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct UserRow {
    pub id: i64,
    pub wallet: Option<String>,
    pub name: String,
    pub avatar_id: Option<String>,
    /// Withdrawable SOL balance.
    pub balance: Amount,
    /// Non-withdrawable catSOL chips.
    pub cat_balance: Amount,
    pub total_won: Amount,
    pub total_spent: Amount,
    pub referrer_id: Option<i64>,
    pub referral_sol_earned: Amount,
    pub referral_cat_earned: Amount,
    pub games_played: i64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct GameRow {
    pub id: Uuid,
    pub user_id: i64,
    pub wallet: Option<String>,
    pub direction: Direction,
    pub stake: Amount,
    pub cat_stake: Amount,
    pub sol_stake: Amount,
    pub start_ts: i64,
    pub end_ts: i64,
    pub start_price: bigdecimal::BigDecimal,
    pub end_price: Option<bigdecimal::BigDecimal>,
    pub start_price_ts: i64,
    pub end_price_ts: Option<i64>,
    pub price_source: String,
    pub status: GameStatus,
    pub payout: Amount,
    pub created_at: DateTime<Utc>,
    pub settled_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct DepositRow {
    pub signature: String,
    pub user_id: i64,
    pub wallet: String,
    pub amount: Amount,
    pub block_time: Option<i64>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct WithdrawalRow {
    pub id: Uuid,
    pub user_id: i64,
    pub wallet: String,
    pub amount: Amount,
    pub fee: Amount,
    pub net: Amount,
    pub request_id: Option<String>,
    pub signature: Option<String>,
    pub raw_transaction: Option<String>,
    pub last_valid_block_height: Option<i64>,
    pub status: WithdrawalStatus,
    pub error: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct AdminTotals {
    pub users: i64,
    pub games: i64,
    pub pending_games: i64,
    pub settled_games: i64,
    pub total_stake: Amount,
    pub settled_stake: Amount,
    pub total_payout: Amount,
    pub deposits_count: i64,
    pub deposits_units: Amount,
    pub withdrawals_count: i64,
    pub pending_withdrawals: i64,
    pub withdrawal_fees: Amount,
    pub referral_paid_sol: Amount,
    pub sol_ledger_delta: Amount,
    pub cat_ledger_delta: Amount,
    pub user_liability: Amount,
    pub pending_potential: Amount,
}

#[derive(Debug, Clone)]
pub struct AdminSnapshot {
    pub totals: AdminTotals,
    pub recent_games: Vec<GameRow>,
    pub recent_deposits: Vec<DepositRow>,
    pub recent_withdrawals: Vec<WithdrawalRow>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct LeaderboardEntry {
    pub wallet: Option<String>,
    pub name: String,
    pub avatar_id: Option<String>,
    pub net: Amount,
    pub games: i64,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct RecentGameRow {
    pub id: Uuid,
    pub name: String,
    pub avatar_id: Option<String>,
    pub direction: Direction,
    pub stake: Amount,
    pub payout: Amount,
    pub status: GameStatus,
    pub start_ts: i64,
    pub end_ts: i64,
    pub start_price: bigdecimal::BigDecimal,
    pub end_price: Option<bigdecimal::BigDecimal>,
    pub start_price_ts: i64,
    pub end_price_ts: Option<i64>,
    pub settled_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Copy, Default, sqlx::FromRow)]
pub struct RollStats {
    pub wins: i64,
    pub losses: i64,
    pub up: i64,
    pub down: i64,
    pub side: i64,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct SolvencyNumbers {
    pub liabilities: Amount,
    pub pending_potential: Amount,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct GiftInviteRow {
    pub code: String,
    pub creator_id: i64,
    pub amount: Amount,
    pub claimed_by: Option<i64>,
    pub claimed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct GiftInviteSummaryRow {
    pub code: String,
    pub amount: Amount,
    pub claimed_by: Option<i64>,
    pub claimed_by_name: Option<String>,
    pub claimed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}
