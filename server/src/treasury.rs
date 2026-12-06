use async_graphql::Enum;
use serde::Serialize;

use crate::{
    amount::Amount,
    db::{admin, settings},
    error::AppResult,
    solana::{resolve_treasury_address, treasury_key_matches_address},
    state::AppState,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Enum)]
#[serde(rename_all = "snake_case")]
#[graphql(rename_items = "snake_case")]
pub enum PlayDisabledReason {
    Paused,
    TreasuryUnconfigured,
    TreasuryKeyMissing,
    TreasuryKeyMismatch,
    TreasuryLow,
    RpcUnavailable,
}

impl std::fmt::Display for PlayDisabledReason {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(self.message())
    }
}

impl PlayDisabledReason {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Paused => "paused",
            Self::TreasuryUnconfigured => "treasury_unconfigured",
            Self::TreasuryKeyMissing => "treasury_key_missing",
            Self::TreasuryKeyMismatch => "treasury_key_mismatch",
            Self::TreasuryLow => "treasury_low",
            Self::RpcUnavailable => "rpc_unavailable",
        }
    }

    pub fn message(self) -> &'static str {
        match self {
            Self::Paused => "Live play is paused",
            Self::TreasuryUnconfigured => "Treasury wallet is not configured",
            Self::TreasuryKeyMissing => "Treasury signing key is not configured",
            Self::TreasuryKeyMismatch => "Treasury signing key does not match the deposit address",
            Self::TreasuryLow => "House balance too low for payouts",
            Self::RpcUnavailable => "Solana RPC is unavailable",
        }
    }
}

#[derive(Debug, Clone)]
pub struct TreasuryStatus {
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

pub async fn status(state: &AppState, prospective_outcome: Amount) -> AppResult<TreasuryStatus> {
    let paused = settings::game_paused(&state.db).await?;
    let solvency = admin::solvency(&state.db).await?;
    let address = resolve_treasury_address(&state.config);

    let balance = match address {
        Some(address) => state.solana.sol_balance(&address.to_string()).await,
        None => None,
    };

    let required = solvency.liabilities
        + solvency.pending_potential
        + prospective_outcome.max(Amount::ZERO)
        + state.config.solvency_buffer;

    let reason = if paused {
        Some(PlayDisabledReason::Paused)
    } else if address.is_none() {
        Some(PlayDisabledReason::TreasuryUnconfigured)
    } else if state
        .config
        .treasury_private_key
        .as_deref()
        .and_then(crate::solana::parse_keypair)
        .is_none()
    {
        Some(PlayDisabledReason::TreasuryKeyMissing)
    } else if treasury_key_matches_address(&state.config) != Some(true) {
        Some(PlayDisabledReason::TreasuryKeyMismatch)
    } else if balance.is_none() {
        Some(PlayDisabledReason::RpcUnavailable)
    } else if balance.is_some_and(|balance| balance < required) {
        Some(PlayDisabledReason::TreasuryLow)
    } else {
        None
    };

    Ok(TreasuryStatus {
        address: address.map(|address| address.to_string()),
        balance,
        liabilities: solvency.liabilities,
        pending_potential: solvency.pending_potential,
        buffer: state.config.solvency_buffer,
        required,
        surplus: balance.map(|balance| balance - required),
        paused,
        play_enabled: reason.is_none(),
        reason,
        key_configured: state
            .config
            .treasury_private_key
            .as_deref()
            .and_then(crate::solana::parse_keypair)
            .is_some(),
        key_matches_address: treasury_key_matches_address(&state.config),
    })
}

pub async fn setting_game_enabled(state: &AppState, enabled: bool) -> AppResult<TreasuryStatus> {
    settings::set_game_enabled(&state.db, enabled).await?;
    status(state, Amount::ZERO).await
}

/// Deposits can only be accepted when the treasury can actually be paid out.
/// Otherwise players could fund accounts that are impossible to withdraw.
pub fn deposits_enabled(config: &crate::config::Config) -> bool {
    let key = config
        .treasury_private_key
        .as_deref()
        .and_then(crate::solana::wallet::parse_keypair);
    key.is_some() && treasury_key_matches_address(config) == Some(true)
}
