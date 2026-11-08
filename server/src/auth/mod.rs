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
    pub wallet: Option<String>,
}

pub fn authenticate(config: &Config, headers: &HeaderMap) -> AuthContext {
    let wallet = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .map(str::trim)
        .filter(|token| !token.is_empty())
        .and_then(|token| {
            token::verify_session_token(token, &config.auth_secret, chrono::Utc::now().timestamp())
        });

    AuthContext { wallet }
}

pub fn is_admin(config: &Config, wallet: &str) -> bool {
    config
        .admin_wallet
        .as_deref()
        .is_some_and(|admin| admin == wallet)
}

pub async fn require_user(state: &AppState, auth: &AuthContext) -> AppResult<UserRow> {
    let wallet = auth
        .wallet
        .as_deref()
        .ok_or_else(|| AppError::Unauthenticated("Log in to continue".to_string()))?;
    users::get_or_create(&state.db, wallet)
        .await
        .map_err(Into::into)
}

pub async fn require_admin(state: &AppState, auth: &AuthContext) -> AppResult<UserRow> {
    let user = require_user(state, auth).await?;
    if !is_admin(&state.config, &user.wallet) {
        return Err(AppError::Forbidden("Admin only".to_string()));
    }
    Ok(user)
}
