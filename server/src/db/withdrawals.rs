use sqlx::PgPool;
use uuid::Uuid;

use crate::{amount::Amount, error::AppResult};

use super::{
    models::{LedgerKind, WithdrawalRow, WithdrawalStatus},
    users,
};

/// Rows younger than this are assumed to still be handled by the live request
/// and are skipped by the background reconciler.
pub const RECONCILE_GRACE_SECONDS: i64 = 30;

pub struct ReservedWithdrawal {
    pub id: Uuid,
    pub balance: Amount,
}

pub enum ReserveOutcome {
    Created(ReservedWithdrawal),
    Existing(Box<WithdrawalRow>),
    Insufficient,
}

/// Debits the balance and records a pending withdrawal, atomically.
///
/// The signed transaction is persisted in the same transaction as the debit:
/// once a row exists it can always be rebroadcast or reconciled, and a crash
/// can never leave a debit without a record of what was broadcast.
///
/// When `request_id` is supplied, a retry returns the row created by the first
/// attempt instead of debiting twice or broadcasting twice.
#[allow(clippy::too_many_arguments)]
pub async fn reserve(
    pool: &PgPool,
    user_id: i64,
    destination: &str,
    amount: Amount,
    fee: Amount,
    net: Amount,
    request_id: Option<&str>,
    signature: &str,
    raw_transaction: &str,
    last_valid_block_height: Option<i64>,
) -> AppResult<ReserveOutcome> {
    let mut tx = pool.begin().await?;
    let id = Uuid::new_v4();

    let inserted = sqlx::query_as::<_, WithdrawalRow>(
        r#"
        INSERT INTO withdrawals
            (id, user_id, wallet, amount, fee, net, status, request_id,
             signature, raw_transaction, last_valid_block_height)
        VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $9, $10)
        ON CONFLICT DO NOTHING
        RETURNING *
        "#,
    )
    .bind(id)
    .bind(user_id)
    .bind(destination)
    .bind(amount)
    .bind(fee)
    .bind(net)
    .bind(request_id)
    .bind(signature)
    .bind(raw_transaction)
    .bind(last_valid_block_height)
    .fetch_optional(&mut *tx)
    .await?;

    let Some(_) = inserted else {
        let existing = match request_id {
            Some(request_id) => {
                sqlx::query_as::<_, WithdrawalRow>(
                    "SELECT * FROM withdrawals WHERE user_id = $1 AND request_id = $2",
                )
                .bind(user_id)
                .bind(request_id)
                .fetch_optional(&mut *tx)
                .await?
            }
            None => None,
        };
        tx.rollback().await.ok();
        return match existing {
            Some(existing) => Ok(ReserveOutcome::Existing(Box::new(existing))),
            None => Err(crate::error::AppError::unavailable(
                "The withdrawal could not be recorded. Try again.",
            )),
        };
    };

    let Some(balance) = users::debit_balance(&mut tx, user_id, amount).await? else {
        tx.rollback().await.ok();
        return Ok(ReserveOutcome::Insufficient);
    };

    sqlx::query("INSERT INTO ledger_entries (ref, user_id, kind, amount) VALUES ($1, $2, $3, $4)")
        .bind(format!("withdraw:{id}"))
        .bind(user_id)
        .bind(LedgerKind::Withdraw)
        .bind(Amount::ZERO - amount)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok(ReserveOutcome::Created(ReservedWithdrawal { id, balance }))
}

pub async fn get(pool: &PgPool, id: Uuid) -> Result<Option<WithdrawalRow>, sqlx::Error> {
    sqlx::query_as::<_, WithdrawalRow>("SELECT * FROM withdrawals WHERE id = $1")
        .bind(id)
        .fetch_optional(pool)
        .await
}

/// Looks up a previously reserved withdrawal so retries return the original
/// result without signing or broadcasting again.
pub async fn find_by_request_id(
    pool: &PgPool,
    user_id: i64,
    request_id: &str,
) -> Result<Option<WithdrawalRow>, sqlx::Error> {
    sqlx::query_as::<_, WithdrawalRow>(
        "SELECT * FROM withdrawals WHERE user_id = $1 AND request_id = $2",
    )
    .bind(user_id)
    .bind(request_id)
    .fetch_optional(pool)
    .await
}

/// Unresolved rows that the live request has finished handling.
pub async fn unresolved(pool: &PgPool, limit: i64) -> Result<Vec<WithdrawalRow>, sqlx::Error> {
    sqlx::query_as::<_, WithdrawalRow>(
        r#"
        SELECT * FROM withdrawals
        WHERE status IN ('pending', 'sent')
          AND created_at < now() - make_interval(secs => $2)
        ORDER BY created_at
        LIMIT $1
        "#,
    )
    .bind(limit)
    .bind(RECONCILE_GRACE_SECONDS as f64)
    .fetch_all(pool)
    .await
}

pub async fn mark_status(
    pool: &PgPool,
    id: Uuid,
    status: WithdrawalStatus,
    note: Option<&str>,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        UPDATE withdrawals
        SET status = $2,
            error = $3,
            updated_at = now()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(status)
    .bind(note.map(|note| note.chars().take(240).collect::<String>()))
    .execute(pool)
    .await?;
    Ok(())
}

/// Returns a reserved amount when the transaction never reached the network or
/// failed on-chain. The ledger reference makes the refund idempotent.
pub async fn refund(
    pool: &PgPool,
    user_id: i64,
    id: Uuid,
    amount: Amount,
    reason: &str,
) -> Result<(), sqlx::Error> {
    let mut tx = pool.begin().await?;

    let credited = sqlx::query_scalar::<_, String>(
        r#"
        INSERT INTO ledger_entries (ref, user_id, kind, amount)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (ref) DO NOTHING
        RETURNING ref
        "#,
    )
    .bind(format!("withdraw-refund:{id}"))
    .bind(user_id)
    .bind(LedgerKind::WithdrawRefund)
    .bind(amount)
    .fetch_optional(&mut *tx)
    .await?;

    if credited.is_some() {
        users::credit_balance(&mut tx, user_id, amount).await?;
    }

    sqlx::query(
        r#"
        UPDATE withdrawals
        SET status = 'failed', error = $2, updated_at = now()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(reason.chars().take(240).collect::<String>())
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    Ok(())
}
