use std::{sync::Arc, time::Duration};

use async_graphql::{Context, ID, Subscription};
use futures_util::{StreamExt, stream::BoxStream};
use tokio::sync::broadcast::error::RecvError;
use uuid::Uuid;

use crate::{
    amount::Amount,
    auth::token::verify_game_subscription_token,
    db::{games, users},
    graphql::{
        query::{app_state, game_view, now_ms},
        types::{CandleView, GameStateResult, SocialFeed},
    },
    state::AppState,
};

#[derive(Default)]
pub struct Subscription;

#[Subscription]
impl Subscription {
    /// Finalized one-second candles. Every client receives the same events from
    /// the server's single upstream Binance websocket, so the server remains the
    /// only component that talks to the exchange.
    async fn candles(&self, ctx: &Context<'_>) -> BoxStream<'static, CandleView> {
        let Ok(state) = app_state(ctx) else {
            return futures_util::stream::empty().boxed();
        };

        futures_util::stream::unfold(state.market.subscribe(), |mut receiver| async move {
            loop {
                match receiver.recv().await {
                    Ok(candle) => return Some((CandleView::from(&candle), receiver)),
                    // A lagging client misses candles instead of stalling the feed.
                    Err(RecvError::Lagged(_)) => continue,
                    Err(RecvError::Closed) => return None,
                }
            }
        })
        .boxed()
    }

    /// Shared social proof feed: recent rounds, roll stats, online count, house
    /// PnL, and available winnings. One server task refreshes the snapshot for
    /// every subscriber.
    async fn social_feed(&self, ctx: &Context<'_>) -> BoxStream<'static, SocialFeed> {
        let Ok(state) = app_state(ctx) else {
            return futures_util::stream::empty().boxed();
        };

        futures_util::stream::unfold(
            (state.social_feed.subscribe(), true),
            |(mut receiver, first)| async move {
                if first {
                    let current: Option<SocialFeed> = (*receiver.borrow()).clone();
                    if let Some(feed) = current {
                        return Some((feed, (receiver, false)));
                    }
                }

                loop {
                    if receiver.changed().await.is_err() {
                        return None;
                    }
                    let current: Option<SocialFeed> = (*receiver.borrow_and_update()).clone();
                    if let Some(feed) = current {
                        return Some((feed, (receiver, false)));
                    }
                }
            },
        )
        .boxed()
    }

    /// Drives a single round to settlement and pushes the result. The token is
    /// issued with the authenticated `play` / `pendingGame` / `game` responses,
    /// so the subscription does not need a session over the websocket.
    async fn game(
        &self,
        ctx: &Context<'_>,
        id: ID,
        token: String,
    ) -> BoxStream<'static, GameStateResult> {
        let Ok(state) = ctx.data::<Arc<AppState>>().cloned() else {
            return futures_util::stream::empty().boxed();
        };
        let Ok(game_id) = Uuid::parse_str(&id.0) else {
            return futures_util::stream::empty().boxed();
        };
        let canonical_id = game_id.to_string();
        if !verify_game_subscription_token(
            &canonical_id,
            &token,
            &state.config.auth_secret,
            chrono::Utc::now().timestamp(),
        ) {
            return futures_util::stream::empty().boxed();
        }

        futures_util::stream::unfold(Some((state, game_id, true)), |next| async move {
            let (state, game_id, first) = next?;

            loop {
                let game = match games::get(&state.db, game_id).await {
                    Ok(Some(game)) => game,
                    Ok(None) => return None,
                    Err(error) => {
                        tracing::warn!(%error, %game_id, "game subscription lookup failed");
                        return None;
                    }
                };

                let settlement = match crate::game::settle_if_due(&state, game).await {
                    Ok(settlement) => settlement,
                    Err(error) => {
                        tracing::warn!(%error, %game_id, "game subscription settlement failed");
                        return None;
                    }
                };
                let pending = settlement.game.status.is_pending();

                // Emit the initial pending state (for the clock and balance),
                // then only the final result.
                if first || !pending {
                    let current = users::get_by_id(&state.db, settlement.game.user_id)
                        .await
                        .ok()
                        .flatten();
                    let (balance, sol_balance, cat_balance) = current
                        .map(|user| {
                            (
                                user.balance + user.cat_balance,
                                user.balance,
                                user.cat_balance,
                            )
                        })
                        .unwrap_or((Amount::ZERO, Amount::ZERO, Amount::ZERO));
                    let update = GameStateResult {
                        game: game_view(&state, &settlement.game),
                        balance,
                        sol_balance,
                        cat_balance,
                        server_now_ms: now_ms(),
                        retry_after_ms: settlement
                            .retry_after_ms
                            .map(|value| value.min(i64::from(i32::MAX)) as i32),
                    };
                    let next = pending.then_some((state, game_id, false));
                    return Some((update, next));
                }

                let delay = settlement.retry_after_ms.unwrap_or(500).clamp(100, 2_000) as u64;
                tokio::time::sleep(Duration::from_millis(delay)).await;
            }
        })
        .boxed()
    }
}
