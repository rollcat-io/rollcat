use sqlx::PgPool;

use crate::{
    amount::Amount,
    error::{AppError, AppResult},
};

use super::{models::LedgerKind, users};

pub enum DepositOutcome {
    Credited { amount: Amount, balance: Amount },
    AlreadyCredited { amount: Amount, balance: Amount },
}

pub async fn record(
    pool: &PgPool,
    user_id: i64,
    wallet: &str,
    signature: &str,
    amount: Amount,
    block_time: Option<i64>,
) -> AppResult<DepositOutcome> {
    let mut tx = pool.begin().await?;

    let inserted = sqlx::query_scalar::<_, Amount>(
        r#"
        INSERT INTO deposits (signature, user_id, wallet, amount, block_time)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (signature) DO NOTHING
        RETURNING amount
        "#,
    )
    .bind(signature)
    .bind(user_id)
    .bind(wallet)
    .bind(amount)
    .bind(block_time)
    .fetch_optional(&mut *tx)
    .await?;

    let Some(credited) = inserted else {
        let existing = sqlx::query_as::<_, (i64, Amount)>(
            "SELECT user_id, amount FROM deposits WHERE signature = $1",
        )
        .bind(signature)
        .fetch_optional(&mut *tx)
        .await?;

        let Some((deposit_user_id, existing_amount)) = existing else {
            return Err(AppError::Unavailable(
                "The deposit could not be recorded. Try again.".to_string(),
            ));
        };
        if deposit_user_id != user_id {
            return Err(AppError::bad_request(
                "That transaction was already credited to another account",
            ));
        }
        let balance = users::balance_in_tx(&mut tx, user_id)
            .await?
            .unwrap_or(Amount::ZERO);
        return Ok(DepositOutcome::AlreadyCredited {
            amount: existing_amount,
            balance,
        });
    };

    sqlx::query("INSERT INTO ledger_entries (ref, user_id, kind, amount) VALUES ($1, $2, $3, $4)")
        .bind(format!("deposit:{signature}"))
        .bind(user_id)
        .bind(LedgerKind::Deposit)
        .bind(credited)
        .execute(&mut *tx)
        .await?;

    let balance = users::credit_balance(&mut tx, user_id, credited).await?;
    tx.commit().await?;

    Ok(DepositOutcome::Credited {
        amount: credited,
        balance,
    })
}
