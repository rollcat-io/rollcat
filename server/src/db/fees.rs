use sqlx::PgPool;

/// Writes the initial fee only when the singleton row does not exist yet.
/// `WITHDRAW_FEE_BPS` is therefore the starting value; later admin changes are
/// preserved across restarts.
pub async fn seed_withdraw_fee_bps(pool: &PgPool, initial_bps: i32) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO withdraw_fee_config (singleton, withdraw_fee_bps)
        VALUES (TRUE, $1)
        ON CONFLICT (singleton) DO NOTHING
        "#,
    )
    .bind(initial_bps)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn withdraw_fee_bps(pool: &PgPool, fallback: i32) -> Result<i32, sqlx::Error> {
    let value = sqlx::query_scalar::<_, i32>(
        "SELECT withdraw_fee_bps FROM withdraw_fee_config WHERE singleton",
    )
    .fetch_optional(pool)
    .await?;
    Ok(value.unwrap_or(fallback))
}

pub async fn set_withdraw_fee_bps(pool: &PgPool, bps: i32) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO withdraw_fee_config (singleton, withdraw_fee_bps, updated_at)
        VALUES (TRUE, $1, now())
        ON CONFLICT (singleton) DO UPDATE
        SET withdraw_fee_bps = EXCLUDED.withdraw_fee_bps, updated_at = now()
        "#,
    )
    .bind(bps)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn seed_referral_fee_bps(pool: &PgPool, initial_bps: i32) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO referral_fee_config (singleton, referral_fee_bps)
        VALUES (TRUE, $1)
        ON CONFLICT (singleton) DO NOTHING
        "#,
    )
    .bind(initial_bps)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn referral_fee_bps(pool: &PgPool, fallback: i32) -> Result<i32, sqlx::Error> {
    let value = sqlx::query_scalar::<_, i32>(
        "SELECT referral_fee_bps FROM referral_fee_config WHERE singleton",
    )
    .fetch_optional(pool)
    .await?;
    Ok(value.unwrap_or(fallback))
}

pub async fn set_referral_fee_bps(pool: &PgPool, bps: i32) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO referral_fee_config (singleton, referral_fee_bps, updated_at)
        VALUES (TRUE, $1, now())
        ON CONFLICT (singleton) DO UPDATE
        SET referral_fee_bps = EXCLUDED.referral_fee_bps, updated_at = now()
        "#,
    )
    .bind(bps)
    .execute(pool)
    .await?;
    Ok(())
}
