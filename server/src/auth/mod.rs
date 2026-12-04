pub mod token;
pub mod wallet;

use axum::http::HeaderMap;

use crate::{
    config::Config,
    db::{UserRow, users},
    error::{AppError, AppResult},
    state::AppState,
};

/// Per-request authentication state derived from the Authorization header.
#[derive(Debug, Clone, Default)]
pub struct AuthContext {
    pub user_id: Option<i64>,
}

pub fn authenticate(config: &Config, headers: &HeaderMap) -> AuthContext {
    let user_id = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .map(str::trim)
        .filter(|token| !token.is_empty())
        .and_then(|token| {
            token::verify_session_token(token, &config.auth_secret, chrono::Utc::now().timestamp())
        });

    AuthContext { user_id }
}

pub fn is_admin(config: &Config, user: &UserRow) -> bool {
    user.wallet
        .as_deref()
        .is_some_and(|wallet| config.admin_wallet.as_deref() == Some(wallet))
}

pub async fn require_user(state: &AppState, auth: &AuthContext) -> AppResult<UserRow> {
    let user_id = auth
        .user_id
        .ok_or_else(|| AppError::Unauthenticated("Log in to continue".to_string()))?;
    users::get_by_id(&state.db, user_id)
        .await?
        .ok_or_else(|| AppError::Unauthenticated("Session expired. Log in again.".to_string()))
}

pub async fn require_admin(state: &AppState, auth: &AuthContext) -> AppResult<UserRow> {
    let user = require_user(state, auth).await?;
    if !is_admin(&state.config, &user) {
        return Err(AppError::Forbidden("Admin only".to_string()));
    }
    Ok(user)
}

/// Deposits, withdrawals, and wallet links belong to wallet accounts only.
pub fn require_wallet<'a>(user: &'a UserRow, action: &str) -> AppResult<&'a str> {
    user.wallet
        .as_deref()
        .ok_or_else(|| AppError::bad_request(format!("Connect a wallet to {action}")))
}
