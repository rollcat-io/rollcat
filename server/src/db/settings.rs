use sqlx::PgPool;

const GAME_ENABLED_KEY: &str = "game_enabled";

pub async fn get(pool: &PgPool, key: &str, fallback: &str) -> Result<String, sqlx::Error> {
    let value = sqlx::query_scalar::<_, String>("SELECT value FROM settings WHERE key = $1")
        .bind(key)
        .fetch_optional(pool)
        .await?;
    Ok(value.unwrap_or_else(|| fallback.to_string()))
}

pub async fn set(pool: &PgPool, key: &str, value: &str) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO settings (key, value, updated_at)
        VALUES ($1, $2, now())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_at = now()
        "#,
    )
    .bind(key)
    .bind(value)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn game_paused(pool: &PgPool) -> Result<bool, sqlx::Error> {
    Ok(get(pool, GAME_ENABLED_KEY, "1").await? == "0")
}

pub async fn set_game_enabled(pool: &PgPool, enabled: bool) -> Result<(), sqlx::Error> {
    set(pool, GAME_ENABLED_KEY, if enabled { "1" } else { "0" }).await
}
