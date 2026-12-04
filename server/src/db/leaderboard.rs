use sqlx::PgPool;

use super::models::LeaderboardEntry;

const NET_EXPRESSION: &str = "(total_won - total_spent)";

pub async fn winners(pool: &PgPool, limit: i64) -> Result<Vec<LeaderboardEntry>, sqlx::Error> {
    let query = format!(
        r#"
        SELECT wallet, name, avatar_id, {NET_EXPRESSION} AS net, games_played AS games
        FROM users
        WHERE games_played > 0 AND {NET_EXPRESSION} > 0
        ORDER BY net DESC, games DESC, wallet ASC
        LIMIT $1
        "#
    );
    sqlx::query_as::<_, LeaderboardEntry>(&query)
        .bind(limit)
        .fetch_all(pool)
        .await
}

pub async fn losers(pool: &PgPool, limit: i64) -> Result<Vec<LeaderboardEntry>, sqlx::Error> {
    let query = format!(
        r#"
        SELECT wallet, name, avatar_id, {NET_EXPRESSION} AS net, games_played AS games
        FROM users
        WHERE games_played > 0 AND {NET_EXPRESSION} < 0
        ORDER BY net ASC, games DESC, wallet ASC
        LIMIT $1
        "#
    );
    sqlx::query_as::<_, LeaderboardEntry>(&query)
        .bind(limit)
        .fetch_all(pool)
        .await
}
