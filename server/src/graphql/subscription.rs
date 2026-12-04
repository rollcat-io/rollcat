use async_graphql::{Context, Subscription};
use futures_util::{StreamExt, stream::BoxStream};
use tokio::sync::broadcast::error::RecvError;

use crate::graphql::{query::app_state, types::CandleView};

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
}
