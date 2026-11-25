use sqlx::PgPool;

use super::models::{RecentGameRow, RollStats};

/// Latest rounds shown in the social proof feed. Pending rounds are included
/// so the chart can draw bets as they are placed; void rounds are omitted.
pub async fn recent_games(pool: &PgPool, limit: i64) -> Result<Vec<RecentGameRow>, sqlx::Error> {
    sqlx::query_as::<_, RecentGameRow>(
        r#"
        SELECT g.id, u.name, g.direction, g.stake, g.payout, g.status,
               g.start_ts, g.end_ts, g.start_price, g.end_price, g.settled_at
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

/// Win/loss split across the most recent settled rounds.
pub async fn roll_stats(pool: &PgPool) -> Result<RollStats, sqlx::Error> {
    sqlx::query_as::<_, RollStats>(
        r#"
        SELECT COUNT(*) FILTER (WHERE status = 'won') AS wins,
               COUNT(*) FILTER (WHERE status = 'lost') AS losses
        FROM (
            SELECT status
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
