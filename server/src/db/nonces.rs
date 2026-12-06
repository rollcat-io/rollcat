use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use chrono::{DateTime, Duration, Utc};
use sqlx::PgPool;

use crate::auth::wallet::build_login_message;

pub struct LoginChallenge {
    pub nonce: String,
    pub message: String,
    pub expires_at: DateTime<Utc>,
}

pub async fn create(
    pool: &PgPool,
    wallet: &str,
    domain: &str,
    ttl_seconds: i64,
) -> Result<LoginChallenge, sqlx::Error> {
    let bytes: [u8; 24] = rand::random();
    let nonce = URL_SAFE_NO_PAD.encode(bytes);
    let issued_at = Utc::now();
    let expires_at = issued_at + Duration::seconds(ttl_seconds);
    let message = build_login_message(wallet, &nonce, domain, issued_at, expires_at);

    sqlx::query("DELETE FROM login_nonces WHERE wallet = $1")
        .bind(wallet)
        .execute(pool)
        .await?;

    sqlx::query(
        r#"
        INSERT INTO login_nonces (nonce, wallet, message, expires_at)
        VALUES ($1, $2, $3, $4)
        "#,
    )
    .bind(&nonce)
    .bind(wallet)
    .bind(&message)
    .bind(expires_at)
    .execute(pool)
    .await?;

    Ok(LoginChallenge {
        nonce,
        message,
        expires_at,
    })
}

pub async fn cleanup_expired(pool: &PgPool) -> Result<u64, sqlx::Error> {
    let result = sqlx::query("DELETE FROM login_nonces WHERE expires_at < now()")
        .execute(pool)
        .await?;
    Ok(result.rows_affected())
}

/// One-time use: the nonce is burned before its signature is checked, so a
/// failed signature always requires a fresh challenge.
pub async fn consume(
    pool: &PgPool,
    nonce: &str,
    wallet: &str,
) -> Result<Option<String>, sqlx::Error> {
    sqlx::query_scalar::<_, String>(
        r#"
        UPDATE login_nonces
        SET used_at = now()
        WHERE nonce = $1
          AND wallet = $2
          AND used_at IS NULL
          AND expires_at > now()
        RETURNING message
        "#,
    )
    .bind(nonce)
    .bind(wallet)
    .fetch_optional(pool)
    .await
}
