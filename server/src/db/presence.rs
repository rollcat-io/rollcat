use sqlx::PgPool;

/// Records that a visitor is currently on the site and prunes long-expired
/// rows in the same statement.
pub async fn touch(pool: &PgPool, visitor_id: &str) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        WITH expired AS (
            DELETE FROM presence
            WHERE last_seen < now() - interval '1 day'
        )
        INSERT INTO presence (visitor_id, last_seen)
        VALUES ($1, now())
        ON CONFLICT (visitor_id) DO UPDATE SET last_seen = now()
        "#,
    )
    .bind(visitor_id)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn online_count(pool: &PgPool) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM presence WHERE last_seen > now() - interval '60 seconds'",
    )
    .fetch_one(pool)
    .await
}
