use std::{env, net::SocketAddr, str::FromStr, sync::Arc, time::Duration};

use anyhow::{Context, Result};
use async_graphql::Enum;
use serde::{Deserialize, Serialize};

use crate::amount::Amount;

const DEV_AUTH_SECRET: &str = "rollcat-development-secret-do-not-use-in-production";
const DEFAULT_SESSION_TTL_SECONDS: i64 = 60 * 60 * 24 * 30;
const DEFAULT_LOGIN_NONCE_TTL_SECONDS: i64 = 5 * 60;
const DEFAULT_DURATION_SECONDS: i64 = 5;
/// Minimum withdrawal fee, in lamports (0.01 SOL).
const DEFAULT_WITHDRAW_FEE_LAMPORTS: i128 = 10_000_000;
/// Initial percentage withdrawal fee, in basis points (5%).
const DEFAULT_WITHDRAW_FEE_BPS: i128 = 500;
/// Initial referral share of losing stakes, in basis points (2%).
const DEFAULT_REFERRAL_FEE_BPS: i128 = 200;
/// Default priority fee for outbound treasury transfers, in micro-lamports per
/// compute unit. Zero would make withdrawals liable to be dropped during
/// congestion.
const DEFAULT_PRIORITY_FEE_MICRO_LAMPORTS: i128 = 10_000;
pub const MAX_BPS: i128 = 10_000;

/// Native SOL precision. All amounts are lamports.
pub const SOL_DECIMALS: u8 = 9;

const MAX_STAKE_UNITS: i128 = 10i128.pow(15);

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "lowercase")]
#[graphql(rename_items = "lowercase")]
pub enum Network {
    #[default]
    Mainnet,
    Devnet,
    Testnet,
    Localnet,
}

impl Network {
    fn parse(raw: &str) -> Result<Self> {
        let normalized = raw.trim().to_ascii_lowercase();
        match normalized.as_str() {
            "" | "mainnet" => Ok(Self::Mainnet),
            "devnet" => Ok(Self::Devnet),
            "testnet" => Ok(Self::Testnet),
            "localnet" | "localhost" => Ok(Self::Localnet),
            other => anyhow::bail!(
                "SOLANA_NETWORK must be mainnet, devnet, testnet, or localnet (got `{other}`)"
            ),
        }
    }

    pub fn default_rpc(self) -> &'static str {
        match self {
            Self::Mainnet => "https://api.mainnet-beta.solana.com",
            Self::Devnet => "https://api.devnet.solana.com",
            Self::Testnet => "https://api.testnet.solana.com",
            Self::Localnet => "http://127.0.0.1:8899",
        }
    }

    /// Genesis hash used to verify that `RPC_URL` really points at this
    /// cluster. `None` skips the check (localnet has no canonical value).
    pub fn genesis_hash(self) -> Option<&'static str> {
        match self {
            Self::Mainnet => Some("5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d"),
            Self::Devnet => Some("EtWTRABZaYq6iMfeYKouRu166VU2xqa1"),
            Self::Testnet => Some("4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY"),
            Self::Localnet => None,
        }
    }
}

/// Runtime configuration. Everything is read once at boot; changing it requires
/// a restart, which keeps request handling free of environment lookups.
pub struct Config {
    pub database_url: String,
    pub bind_addr: SocketAddr,
    pub auth_secret: String,
    pub auth_domain: String,
    pub session_ttl_seconds: i64,
    pub login_nonce_ttl_seconds: i64,
    pub game_duration_seconds: i64,
    pub stake_amount: Amount,
    pub min_withdraw_amount: Amount,
    /// Minimum withdrawal fee in lamports, deducted from the amount the player
    /// receives so they cover their own on-chain costs.
    pub withdraw_fee: Amount,
    /// Initial percentage withdrawal fee in basis points (100 = 1%). This is
    /// only used to seed the database on first boot; admins change the live
    /// value from the admin page.
    pub initial_withdraw_fee_bps: i128,
    /// Initial referral share of losing stakes in basis points, seeded once.
    pub initial_referral_fee_bps: i128,
    pub solvency_buffer: Amount,
    pub network: Network,
    pub rpc_url: String,
    pub public_rpc_url: String,
    pub treasury_address: Option<String>,
    pub treasury_private_key: Option<String>,
    pub admin_wallet: Option<String>,
    pub cors_origins: Vec<String>,
    pub max_deposit_age_seconds: i64,
    pub request_timeout: Duration,
    /// Priority fee for treasury transfers, in micro-lamports per compute unit.
    pub priority_fee_micro_lamports: u64,
}

impl Config {
    pub fn from_env() -> Result<Arc<Self>> {
        let network = Network::parse(&env_string("SOLANA_NETWORK"))?;

        let auth_secret = env_string("AUTH_SECRET");
        let using_default_secret = auth_secret.is_empty();

        let bind_addr = env_string("BIND_ADDR");
        let bind_addr = if bind_addr.is_empty() {
            "0.0.0.0:8080".to_string()
        } else {
            bind_addr
        };

        Ok(Arc::new(Self {
            database_url: required_env("DATABASE_URL")?,
            bind_addr: SocketAddr::from_str(&bind_addr)
                .with_context(|| format!("BIND_ADDR `{bind_addr}` is not a socket address"))?,
            auth_secret: if using_default_secret {
                DEV_AUTH_SECRET.to_string()
            } else {
                auth_secret
            },
            auth_domain: optional_or(&env_string("AUTH_DOMAIN"), "localhost"),
            session_ttl_seconds: parse_clamped(
                &env_string("SESSION_TTL_SECONDS"),
                i128::from(DEFAULT_SESSION_TTL_SECONDS),
                60,
                60 * 60 * 24 * 365,
            ) as i64,
            login_nonce_ttl_seconds: parse_clamped(
                &env_string("LOGIN_NONCE_TTL_SECONDS"),
                i128::from(DEFAULT_LOGIN_NONCE_TTL_SECONDS),
                60,
                60 * 60,
            ) as i64,
            game_duration_seconds: parse_clamped(
                &env_string("GAME_DURATION_SECONDS"),
                i128::from(DEFAULT_DURATION_SECONDS),
                1,
                120,
            ) as i64,
            stake_amount: Amount(parse_amount(
                &env_string("STAKE_AMOUNT"),
                "STAKE_AMOUNT",
                Amount::one_token(SOL_DECIMALS).get(),
            )?),
            min_withdraw_amount: Amount(parse_amount(
                &env_string("MIN_WITHDRAW_AMOUNT"),
                "MIN_WITHDRAW_AMOUNT",
                Amount::one_token(SOL_DECIMALS).get(),
            )?),
            withdraw_fee: Amount(parse_fee_amount(
                &env_string("WITHDRAW_FEE_AMOUNT"),
                "WITHDRAW_FEE_AMOUNT",
                DEFAULT_WITHDRAW_FEE_LAMPORTS,
            )?),
            initial_withdraw_fee_bps: parse_bps(
                &env_string("WITHDRAW_FEE_BPS"),
                "WITHDRAW_FEE_BPS",
                DEFAULT_WITHDRAW_FEE_BPS,
            )?,
            initial_referral_fee_bps: parse_bps(
                &env_string("REFERRAL_FEE_BPS"),
                "REFERRAL_FEE_BPS",
                DEFAULT_REFERRAL_FEE_BPS,
            )?,
            solvency_buffer: Amount(parse_clamped(
                &env_string("SOLVENCY_BUFFER_AMOUNT"),
                0,
                0,
                MAX_STAKE_UNITS,
            )),
            network,
            rpc_url: optional_or(&env_string("RPC_URL"), network.default_rpc()),
            public_rpc_url: optional_or(&env_string("PUBLIC_RPC_URL"), network.default_rpc()),
            treasury_address: non_empty(env_string("TREASURY_ADDRESS")),
            treasury_private_key: non_empty(env_string("TREASURY_PRIVATE_KEY")),
            admin_wallet: non_empty(env_string("ADMIN_WALLET")),
            cors_origins: env_string("CORS_ORIGINS")
                .split(',')
                .map(str::trim)
                .filter(|origin| !origin.is_empty())
                .map(str::to_string)
                .collect(),
            max_deposit_age_seconds: parse_clamped(
                &env_string("MAX_DEPOSIT_AGE_SECONDS"),
                7 * 24 * 60 * 60,
                60,
                365 * 24 * 60 * 60,
            ) as i64,
            request_timeout: Duration::from_millis(parse_clamped(
                &env_string("REQUEST_TIMEOUT_MS"),
                8_000,
                500,
                60_000,
            ) as u64),
            priority_fee_micro_lamports: parse_clamped(
                &env_string("PRIORITY_FEE_MICRO_LAMPORTS"),
                DEFAULT_PRIORITY_FEE_MICRO_LAMPORTS,
                0,
                1_000_000,
            ) as u64,
        }))
    }

    pub fn using_default_auth_secret(&self) -> bool {
        self.auth_secret == DEV_AUTH_SECRET
    }

    /// The fee withheld from a withdrawal, in lamports: the greater of the
    /// minimum fee and a percentage of the amount. Capped at the withdrawal
    /// amount so the fee can never exceed what the player asked for.
    pub fn withdrawal_fee(&self, amount: Amount, fee_bps: i32) -> Amount {
        let amount = amount.get().max(0);
        let proportional = amount.saturating_mul(i128::from(fee_bps.max(0))) / MAX_BPS;
        Amount(proportional.max(self.withdraw_fee.get()).min(amount))
    }
}

impl std::fmt::Debug for Config {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("Config")
            .field("database_url", &"<redacted>")
            .field("bind_addr", &self.bind_addr)
            .field("auth_secret", &"<redacted>")
            .field("auth_domain", &self.auth_domain)
            .field("session_ttl_seconds", &self.session_ttl_seconds)
            .field("login_nonce_ttl_seconds", &self.login_nonce_ttl_seconds)
            .field("game_duration_seconds", &self.game_duration_seconds)
            .field("stake_amount", &self.stake_amount)
            .field("min_withdraw_amount", &self.min_withdraw_amount)
            .field("withdraw_fee", &self.withdraw_fee)
            .field("initial_withdraw_fee_bps", &self.initial_withdraw_fee_bps)
            .field("initial_referral_fee_bps", &self.initial_referral_fee_bps)
            .field("solvency_buffer", &self.solvency_buffer)
            .field("network", &self.network)
            .field("rpc_url", &"<redacted>")
            .field("public_rpc_url", &self.public_rpc_url)
            .field("treasury_address", &self.treasury_address)
            .field("treasury_private_key", &"<redacted>")
            .field("admin_wallet", &self.admin_wallet)
            .field("cors_origins", &self.cors_origins)
            .field("max_deposit_age_seconds", &self.max_deposit_age_seconds)
            .field("request_timeout", &self.request_timeout)
            .field(
                "priority_fee_micro_lamports",
                &self.priority_fee_micro_lamports,
            )
            .finish()
    }
}

fn env_string(key: &str) -> String {
    env::var(key).unwrap_or_default()
}

fn optional_or(value: &str, fallback: &str) -> String {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

fn non_empty(value: String) -> Option<String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn required_env(key: &str) -> Result<String> {
    let value = env_string(key);
    if value.trim().is_empty() {
        anyhow::bail!("{key} must be set");
    }
    Ok(value)
}

/// Reads a fixed amount from the environment.
///
/// A value containing a decimal point is read as whole SOL (`0.1` is
/// 100_000_000 lamports), which is how the amount is written in `.env` files.
/// A bare integer keeps its historical meaning of raw lamports. Invalid input
/// is rejected at boot instead of silently falling back to the default, since
/// a typo there changes what every round costs.
fn parse_amount(raw: &str, key: &str, fallback: i128) -> Result<i128> {
    let value = raw.trim();
    if value.is_empty() {
        return Ok(fallback);
    }
    let lamports = if value.contains('.') {
        sol_to_lamports(value)
            .with_context(|| format!("{key} `{value}` is not a valid SOL amount"))?
    } else {
        value
            .parse::<i128>()
            .with_context(|| format!("{key} `{value}` is not a valid lamport amount"))?
    };
    if lamports < 1 {
        anyhow::bail!("{key} must be at least 1 lamport (0.000000001 SOL)");
    }
    Ok(lamports.min(MAX_STAKE_UNITS))
}

/// Like [`parse_amount`], but a fixed fee may be zero to disable it.
fn parse_fee_amount(raw: &str, key: &str, fallback: i128) -> Result<i128> {
    let value = raw.trim();
    if value.is_empty() {
        return Ok(fallback);
    }
    let lamports = if value.contains('.') {
        sol_to_lamports(value)
            .with_context(|| format!("{key} `{value}` is not a valid SOL amount"))?
    } else {
        value
            .parse::<i128>()
            .with_context(|| format!("{key} `{value}` is not a valid lamport amount"))?
    };
    if lamports < 0 {
        anyhow::bail!("{key} must not be negative");
    }
    Ok(lamports.min(MAX_STAKE_UNITS))
}

/// Reads a fee in basis points (100 = 1%), clamped to 0–10_000.
fn parse_bps(raw: &str, key: &str, fallback: i128) -> Result<i128> {
    let value = raw.trim();
    if value.is_empty() {
        return Ok(fallback);
    }
    let bps = value
        .parse::<i128>()
        .with_context(|| format!("{key} `{value}` is not a valid basis-point amount"))?;
    if bps < 0 {
        anyhow::bail!("{key} must not be negative");
    }
    Ok(bps.min(MAX_BPS))
}

/// Renders lamports as a decimal SOL string, trimming trailing zeros
/// (`1_000_000_000` becomes `"1"`).
pub fn lamports_to_sol(lamports: i128) -> String {
    let scale = Amount::one_token(SOL_DECIMALS).get();
    let whole = lamports / scale;
    let fraction = lamports % scale;
    if fraction == 0 {
        return whole.to_string();
    }
    let fraction = format!("{fraction:0width$}", width = usize::from(SOL_DECIMALS));
    format!("{whole}.{}", fraction.trim_end_matches('0'))
}

/// Converts a decimal SOL string into lamports without floating point drift.
fn sol_to_lamports(value: &str) -> Option<i128> {
    let (whole, fraction) = value.split_once('.')?;
    if whole.is_empty() || !whole.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    if fraction.len() > usize::from(SOL_DECIMALS)
        || !fraction.bytes().all(|byte| byte.is_ascii_digit())
    {
        return None;
    }
    let fraction_len = fraction.len();
    let whole: i128 = whole.parse().ok()?;
    let fraction: i128 = if fraction_len == 0 {
        0
    } else {
        fraction.parse().ok()?
    };
    let scale = 10i128.checked_pow(u32::from(SOL_DECIMALS) - fraction_len as u32)?;
    whole
        .checked_mul(Amount::one_token(SOL_DECIMALS).get())?
        .checked_add(fraction.checked_mul(scale)?)
}

fn parse_clamped(raw: &str, fallback: i128, min: i128, max: i128) -> i128 {
    raw.trim()
        .parse::<i128>()
        .ok()
        .map(|value| value.clamp(min, max))
        .unwrap_or(fallback)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stake_accepts_decimal_sol_and_lamports() {
        let default = Amount::one_token(SOL_DECIMALS).get();
        assert_eq!(
            parse_amount("0.1", "STAKE_AMOUNT", default).unwrap(),
            100_000_000
        );
        assert_eq!(
            parse_amount("1.5", "STAKE_AMOUNT", default).unwrap(),
            1_500_000_000
        );
        assert_eq!(
            parse_amount("0.000000001", "STAKE_AMOUNT", default).unwrap(),
            1
        );
        assert_eq!(
            parse_amount("250000000", "STAKE_AMOUNT", default).unwrap(),
            250_000_000
        );
        assert_eq!(parse_amount("", "STAKE_AMOUNT", default).unwrap(), default);
    }

    #[test]
    fn stake_rejects_invalid_values() {
        let default = Amount::one_token(SOL_DECIMALS).get();
        assert!(parse_amount("abc", "STAKE_AMOUNT", default).is_err());
        assert!(parse_amount("-1", "STAKE_AMOUNT", default).is_err());
        assert!(parse_amount("0", "STAKE_AMOUNT", default).is_err());
        assert!(parse_amount("0.0000000001", "STAKE_AMOUNT", default).is_err());
    }

    #[test]
    fn min_withdraw_defaults_to_one_sol() {
        let default = Amount::one_token(SOL_DECIMALS).get();
        assert_eq!(
            parse_amount("", "MIN_WITHDRAW_AMOUNT", default).unwrap(),
            default
        );
        assert_eq!(
            parse_amount("0.5", "MIN_WITHDRAW_AMOUNT", default).unwrap(),
            500_000_000
        );
    }

    #[test]
    fn withdraw_fee_bps_parses() {
        assert_eq!(
            parse_bps("", "WITHDRAW_FEE_BPS", DEFAULT_WITHDRAW_FEE_BPS).unwrap(),
            DEFAULT_WITHDRAW_FEE_BPS
        );
        assert_eq!(
            parse_bps("500", "WITHDRAW_FEE_BPS", DEFAULT_WITHDRAW_FEE_BPS).unwrap(),
            500
        );
        // Zero is allowed so the percentage can be disabled.
        assert_eq!(
            parse_bps("0", "WITHDRAW_FEE_BPS", DEFAULT_WITHDRAW_FEE_BPS).unwrap(),
            0
        );
        assert_eq!(
            parse_bps("20000", "WITHDRAW_FEE_BPS", DEFAULT_WITHDRAW_FEE_BPS).unwrap(),
            MAX_BPS
        );
        assert!(parse_bps("-1", "WITHDRAW_FEE_BPS", 0).is_err());
        assert!(parse_bps("abc", "WITHDRAW_FEE_BPS", 0).is_err());
    }

    #[test]
    fn withdraw_fee_is_the_greater_of_percentage_and_minimum() {
        let config = Config {
            database_url: String::new(),
            bind_addr: "0.0.0.0:0".parse().unwrap(),
            auth_secret: String::new(),
            auth_domain: String::new(),
            session_ttl_seconds: 0,
            login_nonce_ttl_seconds: 0,
            game_duration_seconds: 0,
            stake_amount: Amount::ZERO,
            min_withdraw_amount: Amount::ZERO,
            withdraw_fee: Amount(DEFAULT_WITHDRAW_FEE_LAMPORTS),
            initial_withdraw_fee_bps: DEFAULT_WITHDRAW_FEE_BPS,
            initial_referral_fee_bps: DEFAULT_REFERRAL_FEE_BPS,
            solvency_buffer: Amount::ZERO,
            network: Network::Mainnet,
            rpc_url: String::new(),
            public_rpc_url: String::new(),
            treasury_address: None,
            treasury_private_key: None,
            admin_wallet: None,
            cors_origins: Vec::new(),
            max_deposit_age_seconds: 0,
            request_timeout: Duration::from_secs(1),
            priority_fee_micro_lamports: DEFAULT_PRIORITY_FEE_MICRO_LAMPORTS as u64,
        };

        // 0.1 SOL pays 5% = 0.005 SOL, so the 0.01 SOL minimum applies.
        assert_eq!(
            config.withdrawal_fee(Amount(100_000_000), 500).get(),
            10_000_000
        );
        // 1 SOL pays 5% = 0.05 SOL, which beats the minimum.
        assert_eq!(
            config.withdrawal_fee(Amount(1_000_000_000), 500).get(),
            50_000_000
        );
        // The fee tracks the live basis points passed in, not the initial env.
        assert_eq!(
            config.withdrawal_fee(Amount(1_000_000_000), 100).get(),
            10_000_000
        );
        // The fee never exceeds the withdrawal amount.
        assert_eq!(config.withdrawal_fee(Amount(150), 500).get(), 150);
    }

    #[test]
    fn lamports_render_as_sol() {
        assert_eq!(lamports_to_sol(1_000_000_000), "1");
        assert_eq!(lamports_to_sol(500_000_000), "0.5");
        assert_eq!(lamports_to_sol(1), "0.000000001");
    }

    #[test]
    fn network_parses_known_clusters() {
        assert_eq!(Network::parse("mainnet").unwrap(), Network::Mainnet);
        assert_eq!(Network::parse("devnet").unwrap(), Network::Devnet);
        assert_eq!(Network::parse(" Devnet ").unwrap(), Network::Devnet);
        assert_eq!(Network::parse("testnet").unwrap(), Network::Testnet);
        assert_eq!(Network::parse("localnet").unwrap(), Network::Localnet);
        assert_eq!(Network::parse("localhost").unwrap(), Network::Localnet);
        assert!(Network::parse("devnett").is_err());
    }

    #[test]
    fn network_default_rpc_matches_cluster() {
        assert_eq!(
            Network::Devnet.default_rpc(),
            "https://api.devnet.solana.com"
        );
    }
}
