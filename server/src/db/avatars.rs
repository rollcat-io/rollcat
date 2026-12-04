use sqlx::PgPool;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct AvatarRow {
    pub content_type: String,
    pub bytes: Vec<u8>,
}

/// Content-addressed insert. The same image is stored only once.
pub async fn store(
    pool: &PgPool,
    id: &str,
    content_type: &str,
    bytes: &[u8],
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO avatars (id, content_type, bytes)
        VALUES ($1, $2, $3)
        ON CONFLICT (id) DO NOTHING
        "#,
    )
    .bind(id)
    .bind(content_type)
    .bind(bytes)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn get(pool: &PgPool, id: &str) -> Result<Option<AvatarRow>, sqlx::Error> {
    sqlx::query_as::<_, AvatarRow>("SELECT content_type, bytes FROM avatars WHERE id = $1")
        .bind(id)
        .fetch_optional(pool)
        .await
}
