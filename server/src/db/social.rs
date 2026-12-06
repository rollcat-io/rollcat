use sqlx::PgPool;

use crate::amount::Amount;

use super::models::{RecentGameRow, RollStats};

/// Latest rounds shown in the social proof feed. Pending rounds are included
/// so the chart can draw bets as they are placed; void rounds are omitted.
pub async fn recent_games(pool: &PgPool, limit: i64) -> Result<Vec<RecentGameRow>, sqlx::Error> {
    sqlx::query_as::<_, RecentGameRow>(
        r#"
        SELECT g.id, u.name, u.avatar_id, g.direction, g.stake, g.payout, g.status,
               g.start_ts, g.end_ts, g.start_price, g.end_price,
               g.start_price_ts, g.end_price_ts, g.settled_at
        FROM games g
        JOIN users u ON u.id = g.user_id
        WHERE g.status <> 'void'
          AND (g.status <> 'pending' OR g.created_at > now() - interval '5 minutes')
        ORDER BY g.created_at DESC, g.start_ts DESC
        LIMIT $1
        "#,
    )
    .bind(limit)
    .fetch_all(pool)
    .await
}

/// Win/loss split and price-move split across the most recent settled rounds.
pub async fn roll_stats(pool: &PgPool) -> Result<RollStats, sqlx::Error> {
    sqlx::query_as::<_, RollStats>(
        r#"
        SELECT COUNT(*) FILTER (WHERE status = 'won') AS wins,
               COUNT(*) FILTER (WHERE status = 'lost') AS losses,
               COUNT(*) FILTER (WHERE end_price > start_price) AS up,
               COUNT(*) FILTER (WHERE end_price < start_price) AS down,
               COUNT(*) FILTER (WHERE end_price = start_price) AS side
        FROM (
            SELECT status, start_price, end_price
            FROM games
            WHERE status IN ('won', 'lost')
            ORDER BY settled_at DESC NULLS LAST
            LIMIT 100
        ) recent
        "#,
    )
    .fetch_one(pool)
    .await
}

/// House profit from settled rounds and cash-out fees, net of referral
/// payouts. Cat referral payouts are excluded because catSOL is not SOL.
pub async fn house_pnl(pool: &PgPool) -> Result<Amount, sqlx::Error> {
    sqlx::query_scalar::<_, Amount>(
        r#"
        SELECT
            COALESCE((
                SELECT SUM(CASE WHEN status = 'lost' THEN stake
                                WHEN status = 'won' THEN -stake END)
                FROM games
                WHERE status IN ('won', 'lost')
            ), 0)
            - COALESCE((
                SELECT SUM(amount) FROM ledger_entries
                WHERE kind = 'referral' AND currency = 'sol'
            ), 0)
            + COALESCE((
                SELECT SUM(fee) FROM withdrawals WHERE status = 'confirmed'
            ), 0)
        "#,
    )
    .fetch_one(pool)
    .await
}
