use bigdecimal::BigDecimal;
use num_traits::FromPrimitive;
use uuid::Uuid;

use crate::{
    amount::Amount,
    db::{
        GameRow, GameStatus, LedgerKind,
        games::{self},
        users,
    },
    error::{AppError, AppResult},
    state::AppState,
};

use super::economics::{payout_for, resolve_outcome};

pub const SETTLE_BUFFER_MS: i64 = 2_000;
pub const SETTLE_GRACE_SECONDS: i64 = 180;

pub struct Settlement {
    pub game: GameRow,
    pub settled: bool,
    pub retry_after_ms: Option<i64>,
}

/// Settles a round once its end price is available. Safe to call concurrently:
/// the game row is locked and the ledger insert gates the balance update.
pub async fn settle_if_due(state: &AppState, game: GameRow) -> AppResult<Settlement> {
    if !game.status.is_pending() {
        return Ok(Settlement {
            game,
            settled: true,
            retry_after_ms: None,
        });
    }

    let end_ms = game.end_ts.saturating_mul(1000);
    let now_ms = chrono::Utc::now().timestamp_millis();
    if now_ms < end_ms + SETTLE_BUFFER_MS {
        return Ok(Settlement {
            game,
            settled: false,
            retry_after_ms: Some((end_ms + SETTLE_BUFFER_MS - now_ms).max(200)),
        });
    }

    let end_price = match state.market.price_at(game.end_ts).await {
        Ok(price) => price,
        Err(error) => {
            tracing::warn!(%error, game = %game.id, "end price lookup failed");
            None
        }
    };

    let Some(end_price) = end_price else {
        if now_ms >= end_ms + SETTLE_GRACE_SECONDS * 1000 {
            let voided = void_game(state, game.id).await?;
            return Ok(Settlement {
                game: voided,
                settled: true,
                retry_after_ms: None,
            });
        }
        return Ok(Settlement {
            game,
            settled: false,
            retry_after_ms: Some(1_000),
        });
    };

    let end_price = BigDecimal::from_f64(end_price)
        .ok_or_else(|| AppError::unavailable("Could not resolve the end price. Try again."))?;
    let status = resolve_outcome(game.direction, &game.start_price, &end_price);
    let payout = payout_for(game.stake, status == GameStatus::Won);
    let settled_game = settle_game(state, game.id, status, &end_price, payout).await?;

    Ok(Settlement {
        game: settled_game,
        settled: true,
        retry_after_ms: None,
    })
}

async fn settle_game(
    state: &AppState,
    id: Uuid,
    status: GameStatus,
    end_price: &BigDecimal,
    payout: Amount,
) -> AppResult<GameRow> {
    let mut tx = state.db.begin().await?;
    let Some(game) = games::lock(&mut tx, id).await? else {
        return Err(AppError::not_found("Game not found"));
    };
    if !game.status.is_pending() {
        return Ok(game);
    }

    let Some(updated) = games::settle(&mut tx, id, status, end_price, payout).await? else {
        return Err(AppError::unavailable(
            "The round could not be settled. Try again.",
        ));
    };

    let kind = match status {
        GameStatus::Won => LedgerKind::Win,
        _ => LedgerKind::Loss,
    };
    let credited = sqlx::query_scalar::<_, String>(
        r#"
        INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (ref) DO NOTHING
        RETURNING ref
        "#,
    )
    .bind(format!("settle:{id}"))
    .bind(game.user_id)
    .bind(kind)
    .bind(payout)
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?;

    if credited.is_some() {
        if status == GameStatus::Won {
            users::credit_win(&mut tx, game.user_id, payout).await?;
        } else {
            users::record_loss(&mut tx, game.user_id).await?;
        }
    }

    tx.commit().await?;
    Ok(updated)
}

async fn void_game(state: &AppState, id: Uuid) -> AppResult<GameRow> {
    let mut tx = state.db.begin().await?;
    let Some(game) = games::lock(&mut tx, id).await? else {
        return Err(AppError::not_found("Game not found"));
    };
    if !game.status.is_pending() {
        return Ok(game);
    }

    let Some(updated) = games::void(&mut tx, id).await? else {
        return Err(AppError::unavailable(
            "The round could not be voided. Try again.",
        ));
    };

    let credited = sqlx::query_scalar::<_, String>(
        r#"
        INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (ref) DO NOTHING
        RETURNING ref
        "#,
    )
    .bind(format!("void:{id}"))
    .bind(game.user_id)
    .bind(LedgerKind::VoidRefund)
    .bind(game.stake)
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?;

    if credited.is_some() {
        users::refund_stake(&mut tx, game.user_id, game.stake).await?;
    }

    tx.commit().await?;
    Ok(updated)
}
