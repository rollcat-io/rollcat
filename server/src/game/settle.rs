use std::time::Duration;

use bigdecimal::BigDecimal;
use uuid::Uuid;

use sqlx::PgConnection;

use crate::{
    amount::Amount,
    db::{
        GameRow, GameStatus, LedgerKind, fees,
        games::{self},
        referrals, users,
    },
    error::{AppError, AppResult},
    state::AppState,
};

use super::economics::{payout_for, resolve_outcome};

pub const SETTLE_BUFFER_MS: i64 = 500;
pub const SETTLE_GRACE_SECONDS: i64 = 180;

pub struct Settlement {
    pub game: GameRow,
    pub settled: bool,
    pub retry_after_ms: Option<i64>,
}

struct ReferralTerms {
    bps: i32,
    referrer_id: Option<i64>,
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

    let end_price = state
        .market
        .wait_for_boundary(game.end_ts, Duration::from_millis(750))
        .await;

    let Some(end_price) = end_price else {
        if chrono::Utc::now().timestamp_millis() >= end_ms + SETTLE_GRACE_SECONDS * 1000 {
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
            retry_after_ms: Some(500),
        });
    };

    let status = resolve_outcome(game.direction, &game.start_price, &end_price.price);
    let payout = payout_for(game.stake, status == GameStatus::Won);
    // The losing stake stays with the house when the player has no referrer.
    // Only an actual referrer earns a share, so a full 50/50 win rate does not
    // drain the pool through self-credited referral fees.
    let referral = if status == GameStatus::Lost {
        let referrer_id =
            sqlx::query_scalar::<_, Option<i64>>("SELECT referrer_id FROM users WHERE id = $1")
                .bind(game.user_id)
                .fetch_one(&state.db)
                .await?;
        match referrer_id {
            Some(referrer_id) => ReferralTerms {
                bps: fees::referral_fee_bps(
                    &state.db,
                    state.config.initial_referral_fee_bps as i32,
                )
                .await?,
                referrer_id: Some(referrer_id),
            },
            None => ReferralTerms {
                bps: 0,
                referrer_id: None,
            },
        }
    } else {
        ReferralTerms {
            bps: 0,
            referrer_id: None,
        }
    };
    let settled_game = settle_game(
        state,
        game.id,
        status,
        &end_price.price,
        end_price.candle_time,
        payout,
        referral,
    )
    .await?;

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
    end_price_ts: i64,
    payout: Amount,
    referral: ReferralTerms,
) -> AppResult<GameRow> {
    let mut tx = state.db.begin().await?;
    let Some(game) = games::lock(&mut tx, id).await? else {
        return Err(AppError::not_found("Game not found"));
    };
    if !game.status.is_pending() {
        return Ok(game);
    }

    let Some(updated) = games::settle(&mut tx, id, status, end_price, end_price_ts, payout).await?
    else {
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
            pay_referral(&mut tx, &game, referral.bps, referral.referrer_id).await?;
        }
    }

    tx.commit().await?;
    Ok(updated)
}

/// Credits the referrer's share of a losing stake. Accounts without a referrer
/// pay nothing, so the whole losing stake remains in the house pool. Chips are
/// shared in chips and SOL in SOL.
async fn pay_referral(
    conn: &mut PgConnection,
    game: &GameRow,
    bps: i32,
    referrer_id: Option<i64>,
) -> Result<(), sqlx::Error> {
    if bps <= 0 {
        return Ok(());
    }

    let Some(referrer_id) = referrer_id else {
        return Ok(());
    };
    if referrer_id == game.user_id {
        return Ok(());
    }

    let sol_fee = referrals::fee(game.sol_stake, bps);
    let cat_fee = referrals::fee(game.cat_stake, bps);

    if sol_fee > Amount::ZERO {
        let inserted = sqlx::query_scalar::<_, String>(
            r#"
            INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id, currency)
            VALUES ($1, $2, $3, $4, $5, 'sol')
            ON CONFLICT (ref) DO NOTHING
            RETURNING ref
            "#,
        )
        .bind(format!("referral:{}:sol", game.id))
        .bind(referrer_id)
        .bind(LedgerKind::Referral)
        .bind(sol_fee)
        .bind(game.id)
        .fetch_optional(&mut *conn)
        .await?;
        if inserted.is_some() {
            users::credit_referral(conn, referrer_id, sol_fee, Amount::ZERO).await?;
        }
    }

    if cat_fee > Amount::ZERO {
        let inserted = sqlx::query_scalar::<_, String>(
            r#"
            INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id, currency)
            VALUES ($1, $2, $3, $4, $5, 'cat')
            ON CONFLICT (ref) DO NOTHING
            RETURNING ref
            "#,
        )
        .bind(format!("referral:{}:cat", game.id))
        .bind(referrer_id)
        .bind(LedgerKind::Referral)
        .bind(cat_fee)
        .bind(game.id)
        .fetch_optional(&mut *conn)
        .await?;
        if inserted.is_some() {
            users::credit_referral(conn, referrer_id, Amount::ZERO, cat_fee).await?;
        }
    }

    Ok(())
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

    if game.sol_stake > Amount::ZERO {
        sqlx::query(
            r#"
            INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id, currency)
            VALUES ($1, $2, $3, $4, $5, 'sol')
            ON CONFLICT (ref) DO NOTHING
            "#,
        )
        .bind(format!("void:{id}:sol"))
        .bind(game.user_id)
        .bind(LedgerKind::VoidRefund)
        .bind(game.sol_stake)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    }

    if game.cat_stake > Amount::ZERO {
        sqlx::query(
            r#"
            INSERT INTO ledger_entries (ref, user_id, kind, amount, game_id, currency)
            VALUES ($1, $2, $3, $4, $5, 'cat')
            ON CONFLICT (ref) DO NOTHING
            "#,
        )
        .bind(format!("void:{id}:cat"))
        .bind(game.user_id)
        .bind(LedgerKind::VoidRefund)
        .bind(game.cat_stake)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    }

    users::refund_stake_split(&mut tx, game.user_id, game.sol_stake, game.cat_stake).await?;

    tx.commit().await?;
    Ok(updated)
}
