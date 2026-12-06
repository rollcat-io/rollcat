use sqlx::PgPool;

use crate::{
    amount::Amount,
    error::{AppError, AppResult},
    state::AppState,
};

use super::{
    gifts,
    models::{GiftInviteRow, GiftInviteSummaryRow, LedgerKind, UserRow},
    users,
};

#[derive(Debug, Clone)]
pub struct ResolvedReferral {
    pub referrer_id: i64,
    pub gift_code: Option<String>,
    pub gift_amount: Amount,
}

#[derive(Debug, Clone)]
pub struct ReferralInfo {
    pub code: String,
    pub referred: i64,
    pub sol_earned: Amount,
    pub cat_earned: Amount,
    pub gift_invites: Vec<GiftInviteSummaryRow>,
}

/// Resolves an invite code: an unclaimed gift code first, then a username.
pub async fn resolve(pool: &PgPool, raw: &str) -> AppResult<Option<ResolvedReferral>> {
    let code = raw.trim();
    if code.is_empty() {
        return Ok(None);
    }

    let gift = sqlx::query_as::<_, GiftInviteRow>(
        "SELECT * FROM gift_invites WHERE lower(code) = lower($1) LIMIT 1",
    )
    .bind(code)
    .fetch_optional(pool)
    .await?;

    if let Some(gift) = gift {
        if gift.claimed_by.is_some() {
            return Err(AppError::bad_request("That invite was already claimed"));
        }
        return Ok(Some(ResolvedReferral {
            referrer_id: gift.creator_id,
            gift_code: Some(gift.code),
            gift_amount: gift.amount,
        }));
    }

    let referrer_id =
        sqlx::query_scalar::<_, i64>("SELECT id FROM users WHERE lower(name) = lower($1) LIMIT 1")
            .bind(code)
            .fetch_optional(pool)
            .await?;

    match referrer_id {
        Some(referrer_id) => Ok(Some(ResolvedReferral {
            referrer_id,
            gift_code: None,
            gift_amount: Amount::ZERO,
        })),
        None => Err(AppError::bad_request("That invite code is invalid")),
    }
}

pub async fn create_guest(
    pool: &PgPool,
    seed: &str,
    referral: Option<ResolvedReferral>,
) -> AppResult<UserRow> {
    let referrer_id = referral.as_ref().map(|referral| referral.referrer_id);
    let gift = referral.as_ref().and_then(|referral| {
        referral
            .gift_code
            .as_deref()
            .map(|code| (code, referral.gift_amount))
    });
    insert_account(pool, None, seed, referrer_id, gift).await
}

pub async fn login_wallet(
    pool: &PgPool,
    wallet: &str,
    referral: Option<ResolvedReferral>,
) -> AppResult<UserRow> {
    if let Some(existing) = users::get_by_wallet(pool, wallet).await? {
        return Ok(existing);
    }
    let referrer_id = referral.as_ref().map(|referral| referral.referrer_id);
    let gift = referral.as_ref().and_then(|referral| {
        referral
            .gift_code
            .as_deref()
            .map(|code| (code, referral.gift_amount))
    });
    insert_account(
        pool,
        Some(wallet),
        &format!("wallet:{wallet}"),
        referrer_id,
        gift,
    )
    .await
}

/// Persists a wallet identity only after its first verified deposit.
pub async fn register_wallet(
    pool: &PgPool,
    wallet: &str,
    referrer_id: Option<i64>,
) -> AppResult<UserRow> {
    if let Some(existing) = users::get_by_wallet(pool, wallet).await? {
        return Ok(existing);
    }
    insert_account(
        pool,
        Some(wallet),
        &format!("wallet:{wallet}"),
        referrer_id,
        None,
    )
    .await
}

async fn insert_account(
    pool: &PgPool,
    wallet: Option<&str>,
    seed: &str,
    referrer_id: Option<i64>,
    gift: Option<(&str, Amount)>,
) -> AppResult<UserRow> {
    let preferred_name = crate::names::for_identity(seed);

    for attempt in 0..8 {
        let name = if attempt == 0 {
            preferred_name.clone()
        } else {
            crate::names::generate()
        };
        let mut tx = pool.begin().await?;

        let inserted = sqlx::query_as::<_, UserRow>(
            r#"
            INSERT INTO users (wallet, name, referrer_id, cat_balance)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT DO NOTHING
            RETURNING *
            "#,
        )
        .bind(wallet)
        .bind(&name)
        .bind(referrer_id)
        .bind(gift.map(|(_, amount)| amount).unwrap_or(Amount::ZERO))
        .fetch_optional(&mut *tx)
        .await;

        match inserted {
            Ok(Some(user)) => {
                if let Some((code, _)) = gift {
                    let claimed = sqlx::query_scalar::<_, Amount>(
                        r#"
                        UPDATE gift_invites
                        SET claimed_by = $2, claimed_at = now()
                        WHERE code = $1 AND claimed_by IS NULL
                        RETURNING amount
                        "#,
                    )
                    .bind(code)
                    .bind(user.id)
                    .fetch_optional(&mut *tx)
                    .await?;

                    let Some(claimed) = claimed else {
                        tx.rollback().await.ok();
                        return Err(AppError::bad_request("That invite was already claimed"));
                    };

                    sqlx::query(
                        r#"
                        INSERT INTO ledger_entries (ref, user_id, kind, amount, currency)
                        VALUES ($1, $2, $3, $4, 'cat')
                        ON CONFLICT (ref) DO NOTHING
                        "#,
                    )
                    .bind(format!("gift-claim:{code}"))
                    .bind(user.id)
                    .bind(LedgerKind::GiftClaim)
                    .bind(claimed)
                    .execute(&mut *tx)
                    .await?;
                }

                tx.commit().await?;
                return Ok(user);
            }
            Ok(None) => {
                tx.rollback().await.ok();
                if let Some(wallet) = wallet
                    && let Some(existing) = users::get_by_wallet(pool, wallet).await?
                {
                    return Ok(existing);
                }
            }
            Err(error) if users::is_unique_violation(&error) => {
                tx.rollback().await.ok();
            }
            Err(error) => return Err(error.into()),
        }
    }

    Err(AppError::unavailable(
        "Could not create an account. Try again.",
    ))
}

/// Converts a guest into a wallet account. The wallet must not already belong
/// to another player.
pub async fn link_wallet(pool: &PgPool, user_id: i64, wallet: &str) -> AppResult<UserRow> {
    let mut tx = pool.begin().await?;
    let user = sqlx::query_as::<_, UserRow>("SELECT * FROM users WHERE id = $1 FOR UPDATE")
        .bind(user_id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or_else(|| AppError::Unauthenticated("Log in to continue".to_string()))?;

    if let Some(current) = user.wallet.as_deref() {
        if current == wallet {
            tx.commit().await?;
            return Ok(user);
        }
        return Err(AppError::bad_request(
            "This account is already linked to a wallet",
        ));
    }

    let taken = sqlx::query_scalar::<_, i64>("SELECT id FROM users WHERE wallet = $1")
        .bind(wallet)
        .fetch_optional(&mut *tx)
        .await?;
    if taken.is_some() {
        return Err(AppError::bad_request(
            "That wallet already has a ROLLCAT account",
        ));
    }

    let updated = sqlx::query_as::<_, UserRow>(
        "UPDATE users SET wallet = $2, updated_at = now() WHERE id = $1 RETURNING *",
    )
    .bind(user_id)
    .bind(wallet)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| {
        if users::is_unique_violation(&error) {
            AppError::bad_request("That wallet already has a ROLLCAT account")
        } else {
            error.into()
        }
    })?;

    tx.commit().await?;
    Ok(updated)
}

/// Accounts without a referrer fall back to the admin account.
pub async fn default_referrer_id(state: &AppState) -> AppResult<Option<i64>> {
    let Some(wallet) = state.config.admin_wallet.as_deref() else {
        return Ok(None);
    };
    Ok(Some(users::get_or_create(&state.db, wallet).await?.id))
}

/// The referrer's share of a losing stake.
pub fn fee(stake: Amount, bps: i32) -> Amount {
    Amount(stake.get().max(0).saturating_mul(i128::from(bps.max(0))) / crate::config::MAX_BPS)
}

pub async fn info(pool: &PgPool, user: &UserRow) -> Result<ReferralInfo, sqlx::Error> {
    let referred =
        sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM users WHERE referrer_id = $1")
            .bind(user.id)
            .fetch_one(pool)
            .await?;
    let gift_invites = gifts::list_for_creator(pool, user.id).await?;

    Ok(ReferralInfo {
        code: user.name.clone(),
        referred,
        sol_earned: user.referral_sol_earned,
        cat_earned: user.referral_cat_earned,
        gift_invites,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn referral_fee_is_a_basis_point_share() {
        assert_eq!(fee(Amount(1_000_000_000), 200), Amount(20_000_000));
        assert_eq!(fee(Amount(1_000_000_000), 0), Amount::ZERO);
        assert_eq!(fee(Amount(1), 200), Amount::ZERO);
    }
}
