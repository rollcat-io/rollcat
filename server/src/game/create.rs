use bigdecimal::BigDecimal;
use num_traits::FromPrimitive;
use uuid::Uuid;

use crate::{
    amount::Amount,
    db::{
        Direction, GameRow, UserRow,
        games::{self, NewGame},
        users,
    },
    error::{AppError, AppResult},
    state::AppState,
};

pub struct CreatedGame {
    pub game: GameRow,
    pub balance: Amount,
}

pub async fn create_game(
    state: &AppState,
    user: &UserRow,
    direction: Direction,
) -> AppResult<CreatedGame> {
    if let Some(pending) = games::pending_for_user(&state.db, user.id).await? {
        return Err(AppError::conflict(
            "Finish your current round first",
            Some(pending.id),
        ));
    }

    let start_ts = chrono::Utc::now().timestamp();
    let start_price = state
        .market
        .price_at(start_ts)
        .await
        .map_err(|error| {
            tracing::warn!(%error, "start price unavailable");
            AppError::unavailable("Price feed unavailable. Try again.")
        })?
        .ok_or_else(|| AppError::unavailable("Could not resolve the start price. Try again."))?;

    let end_ts = start_ts + state.config.game_duration_seconds;
    if chrono::Utc::now().timestamp() >= end_ts {
        return Err(AppError::unavailable("Price feed was too slow. Try again."));
    }

    let start_price = BigDecimal::from_f64(start_price)
        .ok_or_else(|| AppError::unavailable("Could not resolve the start price. Try again."))?;
    let stake = state.config.stake_amount;
    let id = Uuid::new_v4();

    let mut tx = state.db.begin().await?;
    let Some(balance) = users::debit_stake(&mut tx, user.id, stake).await? else {
        return Err(AppError::bad_request("Not enough balance for that round"));
    };

    let game = match games::insert(
        &mut tx,
        NewGame {
            id,
            user_id: user.id,
            wallet: &user.wallet,
            direction,
            stake,
            start_ts,
            end_ts,
            start_price: &start_price,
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

    tx.commit().await?;
    Ok(CreatedGame { game, balance })
}

fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .and_then(|error| error.code())
        .is_some_and(|code| code == "23505")
}
