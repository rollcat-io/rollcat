use bigdecimal::BigDecimal;
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::amount::Amount;

use super::models::{Direction, GameRow, GameStatus};

pub async fn get(pool: &PgPool, id: Uuid) -> Result<Option<GameRow>, sqlx::Error> {
    sqlx::query_as::<_, GameRow>("SELECT * FROM games WHERE id = $1")
        .bind(id)
        .fetch_optional(pool)
        .await
}

pub async fn get_for_user(
    pool: &PgPool,
    id: Uuid,
    user_id: i64,
) -> Result<Option<GameRow>, sqlx::Error> {
    sqlx::query_as::<_, GameRow>("SELECT * FROM games WHERE id = $1 AND user_id = $2")
        .bind(id)
        .bind(user_id)
        .fetch_optional(pool)
        .await
}

pub async fn pending_for_user(pool: &PgPool, user_id: i64) -> Result<Option<GameRow>, sqlx::Error> {
    sqlx::query_as::<_, GameRow>(
        r#"
        SELECT * FROM games
        WHERE user_id = $1 AND status = 'pending'
        ORDER BY created_at DESC
        LIMIT 1
        "#,
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await
}

/// Rounds whose end boundary has passed, for the background settler.
pub async fn pending_due(pool: &PgPool, limit: i64) -> Result<Vec<GameRow>, sqlx::Error> {
    sqlx::query_as::<_, GameRow>(
        r#"
        SELECT * FROM games
        WHERE status = 'pending' AND end_ts < $1
        ORDER BY end_ts ASC
        LIMIT $2
        "#,
    )
    .bind(chrono::Utc::now().timestamp())
    .bind(limit.clamp(1, 32))
    .fetch_all(pool)
    .await
}

/// Locks a single game row for a settlement transaction.
pub async fn lock(conn: &mut PgConnection, id: Uuid) -> Result<Option<GameRow>, sqlx::Error> {
    sqlx::query_as::<_, GameRow>("SELECT * FROM games WHERE id = $1 FOR UPDATE")
        .bind(id)
        .fetch_optional(conn)
        .await
}

pub struct NewGame<'a> {
    pub id: Uuid,
    pub user_id: i64,
    pub wallet: Option<&'a str>,
    pub direction: Direction,
    pub stake: Amount,
    pub cat_stake: Amount,
    pub sol_stake: Amount,
    pub start_ts: i64,
    pub end_ts: i64,
    pub start_price: &'a BigDecimal,
    pub start_price_ts: i64,
    pub price_source: &'a str,
}

pub async fn insert(conn: &mut PgConnection, game: NewGame<'_>) -> Result<GameRow, sqlx::Error> {
    sqlx::query_as::<_, GameRow>(
        r#"
        INSERT INTO games (
            id, user_id, wallet, direction, stake, cat_stake, sol_stake,
            start_ts, end_ts, start_price, start_price_ts, price_source
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
        "#,
    )
    .bind(game.id)
    .bind(game.user_id)
    .bind(game.wallet)
    .bind(game.direction)
    .bind(game.stake)
    .bind(game.cat_stake)
    .bind(game.sol_stake)
    .bind(game.start_ts)
    .bind(game.end_ts)
    .bind(game.start_price)
    .bind(game.start_price_ts)
    .bind(game.price_source)
    .fetch_one(conn)
    .await
}

pub async fn settle(
    conn: &mut PgConnection,
    id: Uuid,
    status: GameStatus,
    end_price: &BigDecimal,
    end_price_ts: i64,
    payout: Amount,
) -> Result<Option<GameRow>, sqlx::Error> {
    sqlx::query_as::<_, GameRow>(
        r#"
        UPDATE games
        SET status = $2,
            end_price = $3,
            end_price_ts = $4,
            payout = $5,
            settled_at = now()
        WHERE id = $1 AND status = 'pending'
        RETURNING *
        "#,
    )
    .bind(id)
    .bind(status)
    .bind(end_price)
    .bind(end_price_ts)
    .bind(payout)
    .fetch_optional(conn)
    .await
}

pub async fn void(conn: &mut PgConnection, id: Uuid) -> Result<Option<GameRow>, sqlx::Error> {
    sqlx::query_as::<_, GameRow>(
        r#"
        UPDATE games
        SET status = 'void', settled_at = now()
        WHERE id = $1 AND status = 'pending'
        RETURNING *
        "#,
    )
    .bind(id)
    .fetch_optional(conn)
    .await
}
