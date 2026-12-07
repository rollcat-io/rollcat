use crate::{
    db::{
        models::{WithdrawalRow, WithdrawalStatus},
        withdrawals,
    },
    error::AppResult,
    solana::rpc::SendResult,
    state::AppState,
};

const SWEEP_LIMIT: i64 = 20;

/// Reconciles unresolved withdrawals. Called periodically from a background
/// task: it confirms landed transactions, rebounds still-valid ones, and
/// refunds transactions whose blockhash has expired without landing.
pub async fn sweep(state: &AppState) -> AppResult<()> {
    let rows = withdrawals::unresolved(&state.db, SWEEP_LIMIT).await?;
    for row in rows {
        if let Err(error) = reconcile_one(state, &row).await {
            tracing::warn!(%error, id = %row.id, "withdrawal reconciliation failed");
        }
    }
    Ok(())
}

pub async fn reconcile_one(state: &AppState, row: &WithdrawalRow) -> AppResult<()> {
    if matches!(
        row.status,
        WithdrawalStatus::Confirmed | WithdrawalStatus::Failed
    ) {
        return Ok(());
    }

    let Some(signature) = row.signature.as_deref() else {
        // Nothing was ever signed, so nothing can have reached the network.
        return refund(
            state,
            row,
            "Withdrawal was never signed or broadcast. Your balance was refunded.",
        )
        .await;
    };

    let status = state.solana.signature_status(signature).await?;
    match status {
        Some(status) if status.failed => {
            return refund(
                state,
                row,
                "The withdrawal failed on-chain. Your balance was refunded.",
            )
            .await;
        }
        Some(status) if status.confirmed => {
            withdrawals::mark_status(&state.db, row.id, WithdrawalStatus::Confirmed, None).await?;
            return Ok(());
        }
        _ => {}
    }

    let last_valid = row
        .last_valid_block_height
        .and_then(|height| u64::try_from(height).ok());
    let expired = match (last_valid, state.solana.block_height().await) {
        (Some(last_valid), Ok(height)) => height > last_valid,
        _ => false,
    };
    if expired {
        return refund(
            state,
            row,
            "The withdrawal transaction expired before confirming. Your balance was refunded.",
        )
        .await;
    }

    // Still inside the blockhash window: re-send the exact signed transaction
    // we recorded before the first broadcast.
    if let Some(wire) = row.raw_transaction.as_deref() {
        match state.solana.send_transaction(wire).await {
            Ok(SendResult::Rejected(reason)) => {
                tracing::warn!(%reason, id = %row.id, "withdrawal rebroadcast rejected; will retry until expiry");
            }
            Ok(_) => {}
            Err(error) => {
                tracing::warn!(%error, id = %row.id, "withdrawal rebroadcast failed");
            }
        }
    }

    Ok(())
}

async fn refund(state: &AppState, row: &WithdrawalRow, reason: &str) -> AppResult<()> {
    withdrawals::refund(&state.db, row.user_id, row.id, row.amount, reason).await?;
    Ok(())
}
