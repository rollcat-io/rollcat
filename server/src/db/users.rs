use sqlx::{PgConnection, PgPool};

use crate::amount::Amount;

use super::models::UserRow;

pub async fn get_or_create(pool: &PgPool, wallet: &str) -> Result<UserRow, sqlx::Error> {
    if let Some(existing) = get_by_wallet(pool, wallet).await? {
        return Ok(existing);
    }

    // Handles are random, so a collision with another player is possible even
    // though the wallet is new. Retry a few times before giving up.
    for _ in 0..8 {
        let name = crate::names::generate();
        match sqlx::query_as::<_, UserRow>(
            r#"
            INSERT INTO users (wallet, name)
            VALUES ($1, $2)
            ON CONFLICT (wallet) DO NOTHING
            RETURNING *
            "#,
        )
        .bind(wallet)
        .bind(&name)
        .fetch_optional(pool)
        .await
        {
            Ok(Some(user)) => return Ok(user),
            Ok(None) => {
                // Another request created this wallet first.
                if let Some(existing) = get_by_wallet(pool, wallet).await? {
                    return Ok(existing);
                }
            }
            Err(error) if is_unique_violation(&error) => continue,
            Err(error) => return Err(error),
        }
    }

    Err(sqlx::Error::Protocol(
        "could not allocate a unique player name".to_string(),
    ))
}

pub async fn get_by_wallet(pool: &PgPool, wallet: &str) -> Result<Option<UserRow>, sqlx::Error> {
    sqlx::query_as::<_, UserRow>("SELECT * FROM users WHERE wallet = $1")
        .bind(wallet)
        .fetch_optional(pool)
        .await
}

pub async fn get_by_id(pool: &PgPool, id: i64) -> Result<Option<UserRow>, sqlx::Error> {
    sqlx::query_as::<_, UserRow>("SELECT * FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(pool)
        .await
}

pub async fn update_profile(
    pool: &PgPool,
    user_id: i64,
    name: &str,
    avatar_id: Option<String>,
) -> Result<UserRow, sqlx::Error> {
    sqlx::query_as::<_, UserRow>(
        r#"
        UPDATE users
        SET name = $1,
            avatar_id = $2,
            updated_at = now()
        WHERE id = $3
        RETURNING *
        "#,
    )
    .bind(name)
    .bind(avatar_id)
    .bind(user_id)
    .fetch_one(pool)
    .await
}

pub async fn balance_in_tx(
    conn: &mut PgConnection,
    user_id: i64,
) -> Result<Option<Amount>, sqlx::Error> {
    sqlx::query_scalar::<_, Amount>("SELECT balance FROM users WHERE id = $1")
        .bind(user_id)
        .fetch_optional(conn)
        .await
}

/// Debits a stake, returning the new balance. `None` means the balance was too low.
pub async fn debit_stake(
    conn: &mut PgConnection,
    user_id: i64,
    amount: Amount,
) -> Result<Option<Amount>, sqlx::Error> {
    sqlx::query_scalar::<_, Amount>(
        r#"
        UPDATE users
        SET balance = balance - $1,
            total_spent = total_spent + $1,
            updated_at = now()
        WHERE id = $2 AND balance >= $1
        RETURNING balance
        "#,
    )
    .bind(amount)
    .bind(user_id)
    .fetch_optional(conn)
    .await
}

/// Credits a settled win and records one more played game.
pub async fn credit_win(
    conn: &mut PgConnection,
    user_id: i64,
    payout: Amount,
) -> Result<Amount, sqlx::Error> {
    sqlx::query_scalar::<_, Amount>(
        r#"
        UPDATE users
        SET balance = balance + $1,
            total_won = total_won + $1,
            games_played = games_played + 1,
            updated_at = now()
        WHERE id = $2
        RETURNING balance
        "#,
    )
    .bind(payout)
    .bind(user_id)
    .fetch_one(conn)
    .await
}

/// Records one more played game without changing the balance.
pub async fn record_loss(conn: &mut PgConnection, user_id: i64) -> Result<(), sqlx::Error> {
    sqlx::query(
        "UPDATE users SET games_played = games_played + 1, updated_at = now() WHERE id = $1",
    )
    .bind(user_id)
    .execute(conn)
    .await?;
    Ok(())
}

/// Debits a balance without touching gameplay counters (used by withdrawals).
pub async fn debit_balance(
    conn: &mut PgConnection,
    user_id: i64,
    amount: Amount,
) -> Result<Option<Amount>, sqlx::Error> {
    sqlx::query_scalar::<_, Amount>(
        r#"
        UPDATE users
        SET balance = balance - $1, updated_at = now()
        WHERE id = $2 AND balance >= $1
        RETURNING balance
        "#,
    )
    .bind(amount)
    .bind(user_id)
    .fetch_optional(conn)
    .await
}

pub async fn credit_balance(
    conn: &mut PgConnection,
    user_id: i64,
    amount: Amount,
) -> Result<Amount, sqlx::Error> {
    sqlx::query_scalar::<_, Amount>(
        "UPDATE users SET balance = balance + $1, updated_at = now() WHERE id = $2 RETURNING balance",
    )
    .bind(amount)
    .bind(user_id)
    .fetch_one(conn)
    .await
}

/// Reverses a stake debit for a voided round.
pub async fn refund_stake(
    conn: &mut PgConnection,
    user_id: i64,
    amount: Amount,
) -> Result<Amount, sqlx::Error> {
    sqlx::query_scalar::<_, Amount>(
        r#"
        UPDATE users
        SET balance = balance + $1,
            total_spent = GREATEST(total_spent - $1, 0),
            updated_at = now()
        WHERE id = $2
        RETURNING balance
        "#,
    )
    .bind(amount)
    .bind(user_id)
    .fetch_one(conn)
    .await
}

pub(crate) fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .and_then(|error| error.code())
        .is_some_and(|code| code == "23505")
}
