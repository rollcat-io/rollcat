use sqlx::PgPool;

use crate::{
    amount::Amount,
    error::{AppError, AppResult},
};

use super::{
    models::{GiftInviteRow, GiftInviteSummaryRow, LedgerKind, UserRow},
    users,
};

pub const MIN_CODE_LENGTH: usize = 3;
pub const MAX_CODE_LENGTH: usize = 24;

/// Gift codes are URL-safe and distinct from the looser username rules.
pub fn normalize_code(input: &str) -> Result<String, &'static str> {
    let code = input.trim();
    let length = code.chars().count();
    if !(MIN_CODE_LENGTH..=MAX_CODE_LENGTH).contains(&length) {
        return Err("An invite name must be 3 to 24 characters");
    }
    if !code
        .chars()
        .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
    {
        return Err("Use letters, numbers, hyphens, or underscores");
    }
    if !code.chars().next().is_some_and(is_edge_character)
        || !code.chars().next_back().is_some_and(is_edge_character)
    {
        return Err("An invite name must start and end with a letter or number");
    }
    Ok(code.to_string())
}

pub async fn create(
    pool: &PgPool,
    creator: &UserRow,
    code: &str,
    amount: Amount,
) -> AppResult<(UserRow, GiftInviteRow)> {
    let code = normalize_code(code).map_err(AppError::bad_request)?;
    if amount <= Amount::ZERO {
        return Err(AppError::bad_request("The gift must be larger than zero"));
    }
    if name_taken_by_player(pool, &code).await? {
        return Err(AppError::bad_request(
            "That invite name belongs to a player",
        ));
    }

    let mut tx = pool.begin().await?;
    let Some(_) = users::debit_balance(&mut tx, creator.id, amount).await? else {
        return Err(AppError::bad_request("Not enough SOL to fund that gift"));
    };

    let invite = sqlx::query_as::<_, GiftInviteRow>(
        r#"
        INSERT INTO gift_invites (code, creator_id, amount)
        VALUES ($1, $2, $3)
        ON CONFLICT DO NOTHING
        RETURNING *
        "#,
    )
    .bind(&code)
    .bind(creator.id)
    .bind(amount)
    .fetch_optional(&mut *tx)
    .await?;

    let Some(invite) = invite else {
        return Err(AppError::bad_request("That invite name is already taken"));
    };

    sqlx::query(
        r#"
        INSERT INTO ledger_entries (ref, user_id, kind, amount, currency)
        VALUES ($1, $2, $3, $4, 'sol')
        "#,
    )
    .bind(format!("gift-fund:{}", invite.code))
    .bind(creator.id)
    .bind(LedgerKind::GiftFund)
    .bind(Amount::ZERO - amount)
    .execute(&mut *tx)
    .await?;

    let updated = sqlx::query_as::<_, UserRow>("SELECT * FROM users WHERE id = $1")
        .bind(creator.id)
        .fetch_one(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok((updated, invite))
}

pub async fn list_for_creator(
    pool: &PgPool,
    creator_id: i64,
) -> Result<Vec<GiftInviteSummaryRow>, sqlx::Error> {
    sqlx::query_as::<_, GiftInviteSummaryRow>(
        r#"
        SELECT g.code, g.amount, g.claimed_by, u.name AS claimed_by_name,
               g.claimed_at, g.created_at
        FROM gift_invites g
        LEFT JOIN users u ON u.id = g.claimed_by
        WHERE g.creator_id = $1
        ORDER BY g.created_at DESC
        "#,
    )
    .bind(creator_id)
    .fetch_all(pool)
    .await
}

pub async fn name_taken(pool: &PgPool, name: &str) -> Result<bool, sqlx::Error> {
    let code = sqlx::query_scalar::<_, String>(
        "SELECT code FROM gift_invites WHERE lower(code) = lower($1) LIMIT 1",
    )
    .bind(name)
    .fetch_optional(pool)
    .await?;
    Ok(code.is_some())
}

async fn name_taken_by_player(pool: &PgPool, name: &str) -> Result<bool, sqlx::Error> {
    let id =
        sqlx::query_scalar::<_, i64>("SELECT id FROM users WHERE lower(name) = lower($1) LIMIT 1")
            .bind(name)
            .fetch_optional(pool)
            .await?;
    Ok(id.is_some())
}

fn is_edge_character(character: char) -> bool {
    character.is_ascii_alphanumeric()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_url_safe_codes() {
        assert_eq!(normalize_code("  johnxyz ").unwrap(), "johnxyz");
        assert_eq!(normalize_code("john-x_2").unwrap(), "john-x_2");
    }

    #[test]
    fn rejects_unsafe_codes() {
        assert!(normalize_code("ab").is_err());
        assert!(normalize_code("_john").is_err());
        assert!(normalize_code("john_").is_err());
        assert!(normalize_code("john xyz").is_err());
        assert!(normalize_code("john.xyz").is_err());
    }
}
