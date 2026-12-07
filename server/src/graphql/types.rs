use async_graphql::SimpleObject;
use num_traits::ToPrimitive;

use crate::{
    amount::Amount,
    config::{Config, Network},
    db::{
        AdminTotals, DepositRow, Direction, GameRow, GameStatus, GiftInviteSummaryRow,
        LeaderboardEntry, RecentGameRow, RollStats, UserRow, WithdrawalRow, WithdrawalStatus,
    },
    market::Candle,
    treasury::{PlayDisabledReason, TreasuryStatus},
};

use super::scalars::Timestamp;

#[derive(SimpleObject)]
pub struct Health {
    pub status: String,
    pub version: String,
}

#[derive(SimpleObject)]
pub struct ServerInfo {
    pub network: Network,
    pub admin_wallet_configured: bool,
    pub treasury_configured: bool,
    pub warnings: Vec<String>,
}

#[derive(SimpleObject)]
pub struct SessionUser {
    pub wallet: Option<String>,
    pub name: String,
    pub avatar: Option<String>,
    /// True once the identity has a persisted account (deposit or gift claim).
    pub registered: bool,
    /// Withdrawable SOL plus catSOL chips.
    pub balance: Amount,
    pub sol_balance: Amount,
    pub cat_balance: Amount,
    pub total_won: Amount,
    pub total_spent: Amount,
    pub referral_sol_earned: Amount,
    pub referral_cat_earned: Amount,
    pub games_played: i32,
}

#[derive(SimpleObject)]
pub struct Session {
    pub user: SessionUser,
    pub is_admin: bool,
}

#[derive(SimpleObject)]
pub struct PublicConfig {
    pub duration_seconds: i32,
    pub stake_amount: Amount,
    pub min_withdraw_amount: Amount,
    pub withdraw_fee: Amount,
    /// Live withdrawal fee in basis points (100 = 1%). Seeded from
    /// `WITHDRAW_FEE_BPS` and changed by admins. The charged fee is the
    /// greater of this percentage and the minimum `withdraw_fee`.
    pub withdraw_fee_bps: i32,
    /// Live referral share of losing stakes in basis points.
    pub referral_fee_bps: i32,
    pub network: Network,
    pub treasury_address: Option<String>,
    pub public_rpc_url: String,
    pub decimals: i32,
    pub play_enabled: bool,
    pub play_disabled_reason: Option<PlayDisabledReason>,
}

#[derive(SimpleObject)]
pub struct Game {
    pub id: String,
    /// Capability token for the `game(id)` subscription.
    pub subscription_token: String,
    pub direction: Direction,
    pub stake: Amount,
    pub debit: Amount,
    pub start_ts: Timestamp,
    pub end_ts: Timestamp,
    pub start_price: f64,
    pub end_price: Option<f64>,
    pub start_price_ts: Timestamp,
    pub end_price_ts: Option<Timestamp>,
    pub status: GameStatus,
    pub payout: Amount,
}

#[derive(SimpleObject)]
pub struct PlayResult {
    pub game: Game,
    pub balance: Amount,
    pub sol_balance: Amount,
    pub cat_balance: Amount,
    pub server_now_ms: f64,
}

#[derive(SimpleObject)]
pub struct GameStateResult {
    pub game: Game,
    pub balance: Amount,
    pub sol_balance: Amount,
    pub cat_balance: Amount,
    pub server_now_ms: f64,
    pub retry_after_ms: Option<i32>,
}

#[derive(SimpleObject, Clone)]
pub struct LeaderboardEntryView {
    pub wallet: Option<String>,
    pub name: String,
    pub avatar: Option<String>,
    pub net: Amount,
    pub games: i32,
}

#[derive(SimpleObject, Clone)]
pub struct RecentGame {
    pub id: String,
    pub name: String,
    pub avatar: Option<String>,
    pub direction: Direction,
    pub stake: Amount,
    pub payout: Amount,
    pub status: GameStatus,
    pub start_ts: Timestamp,
    pub end_ts: Timestamp,
    pub start_price: f64,
    pub end_price: Option<f64>,
    pub start_price_ts: Timestamp,
    pub end_price_ts: Option<Timestamp>,
    pub settled_at: Option<Timestamp>,
}

#[derive(SimpleObject, Clone)]
pub struct RollStatsView {
    pub wins: i32,
    pub losses: i32,
    pub up: i32,
    pub down: i32,
    pub side: i32,
}

#[derive(SimpleObject, Clone)]
pub struct SocialFeed {
    pub roll_stats: RollStatsView,
    pub recent_games: Vec<RecentGame>,
    pub leaderboard: Leaderboard,
    pub online_count: i32,
    pub house_pnl: Amount,
    pub winnings_available: Option<Amount>,
}

#[derive(SimpleObject, Clone)]
pub struct Leaderboard {
    pub winners: Vec<LeaderboardEntryView>,
    pub losers: Vec<LeaderboardEntryView>,
}

#[derive(SimpleObject)]
pub struct CandleView {
    pub time: Timestamp,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

#[derive(SimpleObject)]
pub struct Market {
    pub candles: Vec<CandleView>,
    pub source: String,
    pub server_now_ms: f64,
}

#[derive(SimpleObject)]
pub struct TreasuryStatusView {
    pub address: Option<String>,
    pub balance: Option<Amount>,
    pub liabilities: Amount,
    pub pending_potential: Amount,
    pub buffer: Amount,
    pub required: Amount,
    pub surplus: Option<Amount>,
    pub paused: bool,
    pub play_enabled: bool,
    pub reason: Option<PlayDisabledReason>,
    pub key_configured: bool,
    pub key_matches_address: Option<bool>,
}

#[derive(SimpleObject)]
pub struct LoginChallenge {
    pub nonce: String,
    pub message: String,
    pub expires_at: Timestamp,
}

#[derive(SimpleObject)]
pub struct AuthPayload {
    pub token: String,
    pub user: SessionUser,
    pub is_admin: bool,
}

#[derive(SimpleObject)]
pub struct DepositResult {
    pub signature: String,
    pub amount: Amount,
    pub balance: Amount,
    pub sol_balance: Amount,
    pub cat_balance: Amount,
    pub already_credited: bool,
    pub user: SessionUser,
}

#[derive(SimpleObject)]
pub struct WithdrawResult {
    /// Present once a transaction was signed, even if its confirmation is pending.
    pub signature: Option<String>,
    pub confirmed: bool,
    /// Withdrawal lifecycle state, including `sent`/`pending` cases that need reconciliation.
    pub status: WithdrawalStatus,
    /// Gross amount debited from the player's balance.
    pub amount: Amount,
    /// Fee retained from the withdrawal.
    pub fee: Amount,
    /// Net amount actually sent on-chain.
    pub net: Amount,
    pub balance: Amount,
    pub sol_balance: Amount,
    pub cat_balance: Amount,
}

#[derive(SimpleObject)]
pub struct GiftInviteView {
    pub code: String,
    pub amount: Amount,
    pub claimed: bool,
    pub claimed_by: Option<String>,
    pub created_at: Timestamp,
}

#[derive(SimpleObject)]
pub struct GiftInviteResult {
    pub invite: GiftInviteView,
    pub balance: Amount,
    pub sol_balance: Amount,
    pub cat_balance: Amount,
}

#[derive(SimpleObject)]
pub struct ReferralInfoView {
    pub code: String,
    pub fee_bps: i32,
    pub referred: i32,
    pub sol_earned: Amount,
    pub cat_earned: Amount,
    pub gift_invites: Vec<GiftInviteView>,
}

#[derive(SimpleObject)]
pub struct GiftPreviewView {
    pub code: String,
    pub amount: Amount,
    pub claimed: bool,
}

#[derive(SimpleObject)]
pub struct ReferralPreviewView {
    pub name: String,
    pub avatar: Option<String>,
    pub gift: Option<GiftPreviewView>,
}

impl From<&crate::db::referrals::GiftPreview> for GiftPreviewView {
    fn from(gift: &crate::db::referrals::GiftPreview) -> Self {
        Self {
            code: gift.code.clone(),
            amount: gift.amount,
            claimed: gift.claimed,
        }
    }
}

impl From<crate::db::referrals::ReferralPreview> for ReferralPreviewView {
    fn from(preview: crate::db::referrals::ReferralPreview) -> Self {
        Self {
            name: preview.name,
            avatar: preview.avatar,
            gift: preview.gift.as_ref().map(Into::into),
        }
    }
}

#[derive(SimpleObject)]
pub struct AdminTotalsView {
    pub users: i32,
    pub games: i32,
    pub pending_games: i32,
    pub settled_games: i32,
    pub total_stake: Amount,
    pub settled_stake: Amount,
    pub total_payout: Amount,
    pub deposits_count: i32,
    pub deposits_units: Amount,
    pub withdrawals_count: i32,
    pub pending_withdrawals: i32,
    pub withdrawal_fees: Amount,
    pub referral_paid_sol: Amount,
    pub sol_ledger_delta: Amount,
    pub cat_ledger_delta: Amount,
    pub user_liability: Amount,
    pub pending_potential: Amount,
}

#[derive(SimpleObject)]
pub struct AdminGame {
    pub id: String,
    pub wallet: Option<String>,
    pub direction: Direction,
    pub stake: Amount,
    pub start_price: Option<f64>,
    pub end_price: Option<f64>,
    pub status: GameStatus,
    pub payout: Amount,
    pub created_at: Timestamp,
    pub settled_at: Option<Timestamp>,
}

#[derive(SimpleObject)]
pub struct AdminDeposit {
    pub signature: String,
    pub wallet: String,
    pub amount: Amount,
    pub block_time: Option<Timestamp>,
    pub created_at: Timestamp,
}

#[derive(SimpleObject)]
pub struct AdminWithdrawal {
    pub id: String,
    pub wallet: String,
    pub amount: Amount,
    pub fee: Amount,
    pub net: Amount,
    pub request_id: Option<String>,
    pub signature: Option<String>,
    pub last_valid_block_height: Option<i64>,
    pub status: WithdrawalStatus,
    pub error: Option<String>,
    pub created_at: Timestamp,
}

#[derive(SimpleObject)]
pub struct AdminOverview {
    pub totals: AdminTotalsView,
    pub recent_games: Vec<AdminGame>,
    pub recent_deposits: Vec<AdminDeposit>,
    pub recent_withdrawals: Vec<AdminWithdrawal>,
    pub treasury: TreasuryStatusView,
}

impl From<&UserRow> for SessionUser {
    fn from(row: &UserRow) -> Self {
        Self {
            wallet: row.wallet.clone(),
            name: row.name.clone(),
            avatar: avatar_url(&row.avatar_id),
            registered: true,
            balance: row.balance + row.cat_balance,
            sol_balance: row.balance,
            cat_balance: row.cat_balance,
            total_won: row.total_won,
            total_spent: row.total_spent,
            referral_sol_earned: row.referral_sol_earned,
            referral_cat_earned: row.referral_cat_earned,
            games_played: clamp_count(row.games_played),
        }
    }
}

impl SessionUser {
    pub fn unregistered(wallet: Option<String>, seed: &str) -> Self {
        Self {
            wallet,
            name: crate::names::for_identity(seed),
            avatar: None,
            registered: false,
            balance: Amount::ZERO,
            sol_balance: Amount::ZERO,
            cat_balance: Amount::ZERO,
            total_won: Amount::ZERO,
            total_spent: Amount::ZERO,
            referral_sol_earned: Amount::ZERO,
            referral_cat_earned: Amount::ZERO,
            games_played: 0,
        }
    }
}

impl Game {
    pub fn from_row(row: &GameRow, subscription_token: String) -> Self {
        Self {
            id: row.id.to_string(),
            subscription_token,
            direction: row.direction,
            stake: row.stake,
            debit: row.stake,
            start_ts: Timestamp(row.start_ts),
            end_ts: Timestamp(row.end_ts),
            start_price: row.start_price.to_f64().unwrap_or_default(),
            end_price: row.end_price.as_ref().and_then(ToPrimitive::to_f64),
            start_price_ts: Timestamp(row.start_price_ts),
            end_price_ts: row.end_price_ts.map(Timestamp),
            status: row.status,
            payout: row.payout,
        }
    }
}

impl From<&LeaderboardEntry> for LeaderboardEntryView {
    fn from(row: &LeaderboardEntry) -> Self {
        Self {
            wallet: row.wallet.clone(),
            name: row.name.clone(),
            avatar: avatar_url(&row.avatar_id),
            net: row.net,
            games: clamp_count(row.games),
        }
    }
}

impl From<&RecentGameRow> for RecentGame {
    fn from(row: &RecentGameRow) -> Self {
        Self {
            id: row.id.to_string(),
            name: row.name.clone(),
            avatar: avatar_url(&row.avatar_id),
            direction: row.direction,
            stake: row.stake,
            payout: row.payout,
            status: row.status,
            start_ts: Timestamp(row.start_ts),
            end_ts: Timestamp(row.end_ts),
            start_price: row.start_price.to_f64().unwrap_or_default(),
            end_price: row.end_price.as_ref().and_then(ToPrimitive::to_f64),
            start_price_ts: Timestamp(row.start_price_ts),
            end_price_ts: row.end_price_ts.map(Timestamp),
            settled_at: row.settled_at.map(Timestamp::from),
        }
    }
}

impl From<&RollStats> for RollStatsView {
    fn from(stats: &RollStats) -> Self {
        Self {
            wins: clamp_count(stats.wins),
            losses: clamp_count(stats.losses),
            up: clamp_count(stats.up),
            down: clamp_count(stats.down),
            side: clamp_count(stats.side),
        }
    }
}

impl From<&Candle> for CandleView {
    fn from(candle: &Candle) -> Self {
        Self {
            time: Timestamp(candle.time),
            open: candle.open,
            high: candle.high,
            low: candle.low,
            close: candle.close,
            volume: candle.volume,
        }
    }
}

impl From<&TreasuryStatus> for TreasuryStatusView {
    fn from(status: &TreasuryStatus) -> Self {
        Self {
            address: status.address.clone(),
            balance: status.balance,
            liabilities: status.liabilities,
            pending_potential: status.pending_potential,
            buffer: status.buffer,
            required: status.required,
            surplus: status.surplus,
            paused: status.paused,
            play_enabled: status.play_enabled,
            reason: status.reason,
            key_configured: status.key_configured,
            key_matches_address: status.key_matches_address,
        }
    }
}

impl From<&AdminTotals> for AdminTotalsView {
    fn from(totals: &AdminTotals) -> Self {
        Self {
            users: clamp_count(totals.users),
            games: clamp_count(totals.games),
            pending_games: clamp_count(totals.pending_games),
            settled_games: clamp_count(totals.settled_games),
            total_stake: totals.total_stake,
            settled_stake: totals.settled_stake,
            total_payout: totals.total_payout,
            deposits_count: clamp_count(totals.deposits_count),
            deposits_units: totals.deposits_units,
            withdrawals_count: clamp_count(totals.withdrawals_count),
            pending_withdrawals: clamp_count(totals.pending_withdrawals),
            withdrawal_fees: totals.withdrawal_fees,
            referral_paid_sol: totals.referral_paid_sol,
            sol_ledger_delta: totals.sol_ledger_delta,
            cat_ledger_delta: totals.cat_ledger_delta,
            user_liability: totals.user_liability,
            pending_potential: totals.pending_potential,
        }
    }
}

impl From<&GameRow> for AdminGame {
    fn from(row: &GameRow) -> Self {
        Self {
            id: row.id.to_string(),
            wallet: row.wallet.clone(),
            direction: row.direction,
            stake: row.stake,
            start_price: row.start_price.to_f64(),
            end_price: row.end_price.as_ref().and_then(ToPrimitive::to_f64),
            status: row.status,
            payout: row.payout,
            created_at: Timestamp::from(row.created_at),
            settled_at: row.settled_at.map(Timestamp::from),
        }
    }
}

impl From<&DepositRow> for AdminDeposit {
    fn from(row: &DepositRow) -> Self {
        Self {
            signature: row.signature.clone(),
            wallet: row.wallet.clone(),
            amount: row.amount,
            block_time: row.block_time.map(Timestamp),
            created_at: Timestamp::from(row.created_at),
        }
    }
}

impl From<&WithdrawalRow> for AdminWithdrawal {
    fn from(row: &WithdrawalRow) -> Self {
        Self {
            id: row.id.to_string(),
            wallet: row.wallet.clone(),
            amount: row.amount,
            fee: row.fee,
            net: row.net,
            request_id: row.request_id.clone(),
            signature: row.signature.clone(),
            last_valid_block_height: row.last_valid_block_height,
            status: row.status,
            error: row.error.clone(),
            created_at: Timestamp::from(row.created_at),
        }
    }
}

impl From<&GiftInviteSummaryRow> for GiftInviteView {
    fn from(row: &GiftInviteSummaryRow) -> Self {
        Self {
            code: row.code.clone(),
            amount: row.amount,
            claimed: row.claimed_by.is_some(),
            claimed_by: row.claimed_by_name.clone(),
            created_at: Timestamp::from(row.created_at),
        }
    }
}

impl ServerInfo {
    pub fn from_config(config: &Config) -> Self {
        Self {
            network: config.network,
            admin_wallet_configured: config.admin_wallet.is_some(),
            treasury_configured: config.treasury_address.is_some()
                || config.treasury_private_key.is_some(),
            warnings: config_warnings(config),
        }
    }
}

fn config_warnings(config: &Config) -> Vec<String> {
    let mut warnings = Vec::new();
    if config.using_default_auth_secret() {
        warnings.push("AUTH_SECRET is using the development fallback.".to_string());
    }
    if config.auth_domain == "localhost" {
        warnings.push("AUTH_DOMAIN is still the development default (localhost).".to_string());
    }
    if config.admin_wallet.is_none() {
        warnings.push("ADMIN_WALLET is not set, so nobody can access the admin panel.".to_string());
    }
    if config.treasury_address.is_none() && config.treasury_private_key.is_none() {
        warnings.push("No treasury address or signing key is configured.".to_string());
    }
    if config.treasury_private_key.is_none() {
        warnings
            .push("No treasury signing key, deposits and withdrawals are disabled.".to_string());
    } else if config
        .treasury_private_key
        .as_deref()
        .and_then(crate::solana::parse_keypair)
        .is_none()
    {
        warnings.push(
            "TREASURY_PRIVATE_KEY is not a valid Solana keypair; live play and deposits are disabled."
                .to_string(),
        );
    } else if crate::solana::treasury_key_matches_address(config) != Some(true) {
        warnings.push(
            "TREASURY_PRIVATE_KEY does not match TREASURY_ADDRESS; live play and deposits are disabled."
                .to_string(),
        );
    }
    if config.cors_origins.is_empty() {
        warnings.push(
            "CORS_ORIGINS is empty; browser cross-origin API access is disabled.".to_string(),
        );
    }
    warnings
}

fn clamp_count(value: i64) -> i32 {
    value.clamp(i64::from(i32::MIN), i64::from(i32::MAX)) as i32
}

fn avatar_url(id: &Option<String>) -> Option<String> {
    id.as_ref().map(|id| format!("/avatars/{id}"))
}
