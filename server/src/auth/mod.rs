pub mod token;
pub mod wallet;

use axum::http::HeaderMap;

use crate::{
    config::Config,
    db::{UserRow, users},
    error::{AppError, AppResult},
    state::AppState,
};

use self::token::{SessionClaims, SessionSubject};

/// Per-request authentication state derived from the Authorization header.
#[derive(Debug, Clone, Default)]
pub struct AuthContext {
    pub claims: Option<SessionClaims>,
}

impl AuthContext {
    pub fn subject(&self) -> Option<&SessionSubject> {
        self.claims.as_ref().map(|claims| &claims.subject)
    }

    pub fn referral_id(&self) -> Option<i64> {
        self.claims.as_ref().and_then(|claims| claims.referrer_id)
    }
}

pub fn authenticate(config: &Config, headers: &HeaderMap) -> AuthContext {
    let claims = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .map(str::trim)
        .filter(|token| !token.is_empty())
        .and_then(|token| {
            token::verify_session_token(token, &config.auth_secret, chrono::Utc::now().timestamp())
        });

    AuthContext { claims }
}

pub fn is_admin(config: &Config, user: &UserRow) -> bool {
    user.wallet
        .as_deref()
        .is_some_and(|wallet| config.admin_wallet.as_deref() == Some(wallet))
}

/// Resolves the database account behind a session. Wallet and guest sessions
/// that have not deposited or claimed a gift have no row yet and return `None`.
pub async fn resolve_user(state: &AppState, auth: &AuthContext) -> AppResult<Option<UserRow>> {
    let Some(claims) = auth.claims.as_ref() else {
        return Ok(None);
    };
    match &claims.subject {
        SessionSubject::User(id) => users::get_by_id(&state.db, *id)
            .await?
            .map(Some)
            .ok_or_else(|| AppError::Unauthenticated("Session expired. Log in again.".to_string())),
        SessionSubject::Wallet(wallet) => Ok(users::get_by_wallet(&state.db, wallet).await?),
        SessionSubject::Guest(_) => Ok(None),
    }
}

pub async fn require_user(state: &AppState, auth: &AuthContext) -> AppResult<UserRow> {
    let user = resolve_user(state, auth).await?;
    if let Some(user) = user {
        return Ok(user);
    }
    if auth.claims.is_none() {
        return Err(AppError::Unauthenticated("Log in to continue".to_string()));
    }
    Err(AppError::RegistrationRequired(
        "Deposit SOL or claim an invite to create an account.".to_string(),
    ))
}

pub async fn require_admin(state: &AppState, auth: &AuthContext) -> AppResult<UserRow> {
    let user = require_user(state, auth).await?;
    if !is_admin(&state.config, &user) {
        return Err(AppError::Forbidden("Admin only".to_string()));
    }
    Ok(user)
}

pub async fn require_registered_wallet(
    state: &AppState,
    auth: &AuthContext,
    action: &str,
) -> AppResult<(UserRow, String)> {
    let user = require_user(state, auth).await?;
    let wallet = require_wallet(&user, action)?.to_string();
    Ok((user, wallet))
}

/// Deposits, withdrawals, and wallet links belong to wallet identities only.
pub fn require_wallet<'a>(user: &'a UserRow, action: &str) -> AppResult<&'a str> {
    user.wallet
        .as_deref()
        .ok_or_else(|| AppError::bad_request(format!("Connect a wallet to {action}")))
}

/// Stable seed used to render the pre-registration display name.
pub fn display_seed(claims: &SessionClaims) -> String {
    match &claims.subject {
        SessionSubject::User(id) => format!("user:{id}"),
        SessionSubject::Wallet(wallet) => format!("wallet:{wallet}"),
        SessionSubject::Guest(guest) => format!("guest:{guest}"),
    }
}
