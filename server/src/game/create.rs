use std::time::Duration;

use uuid::Uuid;

use crate::{
    amount::Amount,
    db::{
        Direction, GameRow, LedgerKind, UserRow,
        games::{self, NewGame},
        settings, users,
    },
    error::{AppError, AppResult},
    state::AppState,
    treasury::PlayDisabledReason,
};

pub struct CreatedGame {
    pub game: GameRow,
    pub balance: Amount,
    pub sol_balance: Amount,
    pub cat_balance: Amount,
}

/// A round starts on the next whole-second candle boundary that is at least
/// this far away, so the player gets a short, explicit lead-in and the entry
/// price is a finalized candle close rather than a forming one.
const START_LEAD_MS: i64 = 300;
/// Advisory lock key for serializing the house-exposure check with game inserts.
const PLAY_EXPOSURE_LOCK: i64 = 0x524F4C4C434154;

fn next_start_boundary(now_ms: i64) -> i64 {
    let earliest = now_ms.saturating_add(START_LEAD_MS);
    (earliest + 999).div_euclid(1000)
}

pub async fn create_game(
    state: &AppState,
    user: &UserRow,
    direction: Direction,
    treasury_balance: Amount,
) -> AppResult<CreatedGame> {
    if let Some(pending) = games::pending_for_user(&state.db, user.id).await? {
        return Err(AppError::conflict(
            "Finish your current round first",
            Some(pending.id),
        ));
    }

    let start_ts = next_start_boundary(chrono::Utc::now().timestamp_millis());
    let wait_ms = (start_ts.saturating_mul(1000) - chrono::Utc::now().timestamp_millis())
        .max(0)
        .saturating_add(3_000);
    let start = state
        .market
        .wait_for_boundary(start_ts, Duration::from_millis(wait_ms as u64))
        .await
        .ok_or_else(|| {
            tracing::warn!(start_ts, "start price unavailable for the chosen boundary");
            AppError::unavailable("Price feed unavailable. Try again.")
        })?;

    let end_ts = start_ts + state.config.game_duration_seconds;
    if chrono::Utc::now().timestamp() >= end_ts {
        return Err(AppError::unavailable("Price feed was too slow. Try again."));
    }

    // The admin may have paused play while this request waited for the candle
    // boundary. Re-check so a pause always blocks the next new round.
    if settings::game_paused(&state.db).await? {
        return Err(AppError::Disabled(PlayDisabledReason::Paused));
    }

    let stake = state.config.stake_amount;
    let id = Uuid::new_v4();

    let mut tx = state.db.begin().await?;

    // Serialize exposure checks so two concurrent rounds cannot both pass the
    // solvency check with the same pending-payout snapshot.
    sqlx::query("SELECT pg_advisory_xact_lock($1)")
        .bind(PLAY_EXPOSURE_LOCK)
        .execute(&mut *tx)
        .await?;
    let solvency = crate::db::admin::solvency_conn(&mut tx).await?;
    let required = solvency.liabilities
        + solvency.pending_potential
        + Amount(stake.get().saturating_mul(2))
        + state.config.solvency_buffer;
    if treasury_balance < required {
        return Err(AppError::Disabled(PlayDisabledReason::TreasuryLow));
    }

    let Some(debit) = users::debit_stake_split(&mut tx, user.id, stake).await? else {
        return Err(AppError::bad_request("Not enough balance for that round"));
    };

    let game = match games::insert(
        &mut tx,
        NewGame {
            id,
            user_id: user.id,
            wallet: user.wallet.as_deref(),
            direction,
            stake,
            cat_stake: debit.cat_stake,
            sol_stake: debit.sol_stake,
            start_ts,
            end_ts,
            start_price: &start.price,
            start_price_ts: start.candle_time,
            price_source: "binance",
        },
    )
    .await
    {
        Ok(game) => game,
        Err(error) if is_unique_violation(&error) => {
            tx.rollback().await.ok();
            let pending = games::pending_for_user(&state.db, user.id).await?;
            return Err(AppError::conflict(
                "Finish your current round first",
                pending.map(|game| game.id),
            ));
        }
        Err(error) => return Err(error.into()),
    };

    if debit.sol_stake > Amount::ZERO {
        sqlx::query(
            r#"
            INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id, currency)
            VALUES ($1, $2, $3, $4, $5, 'sol')
            ON CONFLICT (ref) DO NOTHING
            "#,
        )
        .bind(format!("stake:{id}:sol"))
        .bind(user.id)
        .bind(LedgerKind::Stake)
        .bind(Amount::ZERO - debit.sol_stake)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    }

    if debit.cat_stake > Amount::ZERO {
        sqlx::query(
            r#"
            INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id, currency)
            VALUES ($1, $2, $3, $4, $5, 'cat')
            ON CONFLICT (ref) DO NOTHING
            "#,
        )
        .bind(format!("stake:{id}:cat"))
        .bind(user.id)
        .bind(LedgerKind::Stake)
        .bind(Amount::ZERO - debit.cat_stake)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    }

    tx.commit().await?;
    Ok(CreatedGame {
        game,
        balance: debit.balance + debit.cat_balance,
        sol_balance: debit.balance,
        cat_balance: debit.cat_balance,
    })
}

fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .and_then(|error| error.code())
        .is_some_and(|code| code == "23505")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rounds_start_on_the_next_candle_with_a_lead() {
        let base = 1_700_000_000_000;

        for offset in [0, 100, 699, 700, 900, 999] {
            let now = base + offset;
            let boundary = next_start_boundary(now);
            let wait = boundary * 1000 - now;
            assert!(boundary * 1000 >= now + START_LEAD_MS);
            assert!(wait >= START_LEAD_MS, "wait {wait} too short");
            assert!(wait <= 1_300, "wait {wait} too long");
        }
    }
}
