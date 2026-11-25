use sqlx::PgPool;
use uuid::Uuid;

use crate::{amount::Amount, error::AppResult};

use super::{
    models::{LedgerKind, WithdrawalStatus},
    users,
};

pub struct ReservedWithdrawal {
    pub id: Uuid,
    pub balance: Amount,
}

/// Debits the balance and records a pending withdrawal, atomically.
pub async fn reserve(
    pool: &PgPool,
    user_id: i64,
    destination: &str,
    amount: Amount,
) -> AppResult<Option<ReservedWithdrawal>> {
    let mut tx = pool.begin().await?;

    let Some(balance) = users::debit_balance(&mut tx, user_id, amount).await? else {
        return Ok(None);
    };

    let id = Uuid::new_v4();
    sqlx::query(
        r#"
        INSERT INTO withdrawals (id, user_id, wallet, amount, status)
        VALUES ($1, $2, $3, $4, 'pending')
        "#,
    )
    .bind(id)
    .bind(user_id)
    .bind(destination)
    .bind(amount)
    .execute(&mut *tx)
    .await?;

    sqlx::query("INSERT INTO ledger_entries (ref, user_id, kind, amount) VALUES ($1, $2, $3, $4)")
        .bind(format!("withdraw:{id}"))
        .bind(user_id)
        .bind(LedgerKind::Withdraw)
        .bind(Amount::ZERO - amount)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok(Some(ReservedWithdrawal { id, balance }))
}

pub async fn mark_sent(
    pool: &PgPool,
    id: Uuid,
    signature: &str,
    confirmed: bool,
) -> Result<(), sqlx::Error> {
    let status = if confirmed {
        WithdrawalStatus::Confirmed
    } else {
        WithdrawalStatus::Sent
    };
    sqlx::query(
        r#"
        UPDATE withdrawals
        SET signature = $2, status = $3, updated_at = now()
        WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(signature)
    .bind(status)
    .execute(pool)
    .await?;
    Ok(())
}

/// Returns a reserved amount when the transaction never reached the network.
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
