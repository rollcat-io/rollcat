use std::{sync::Arc, time::Duration};

use tokio::sync::watch;

use crate::{
    amount::Amount,
    db::{self, leaderboard, social},
    error::AppResult,
    graphql::types::{Leaderboard, RecentGame, RollStatsView, SocialFeed},
    state::AppState,
    treasury,
};

const REFRESH_INTERVAL: Duration = Duration::from_secs(2);
const RECENT_GAMES_LIMIT: i64 = 40;
const LEADERBOARD_LIMIT: i64 = 5;

/// Shared latest-value channel for the social proof feed. One background task
/// refreshes the snapshot for every connected client, so presence, PnL, and
/// treasury lookups are not repeated per subscriber.
pub struct SocialFeedHub {
    tx: watch::Sender<Option<SocialFeed>>,
}

impl SocialFeedHub {
    pub fn new() -> Arc<Self> {
        let (tx, _) = watch::channel(None);
        Arc::new(Self { tx })
    }

    pub fn subscribe(&self) -> watch::Receiver<Option<SocialFeed>> {
        self.tx.subscribe()
    }

    fn publish(&self, feed: SocialFeed) {
        self.tx.send_replace(Some(feed));
    }
}

/// Starts the single background loop that feeds all social subscriptions.
pub fn spawn(state: &Arc<AppState>) {
    let state = Arc::clone(state);
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(REFRESH_INTERVAL);
        // A slow database round trip should delay the next tick, not burst.
        ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);

        loop {
            ticker.tick().await;
            match snapshot(&state).await {
                Ok(feed) => state.social_feed.publish(feed),
                Err(error) => tracing::warn!(%error, "social feed refresh failed"),
            }
        }
    });
}

async fn snapshot(state: &AppState) -> AppResult<SocialFeed> {
    let (stats, recent_games, winners, losers, online_count, house_pnl) = tokio::try_join!(
        social::roll_stats(&state.db),
        social::recent_games(&state.db, RECENT_GAMES_LIMIT),
        leaderboard::winners(&state.db, LEADERBOARD_LIMIT),
        leaderboard::losers(&state.db, LEADERBOARD_LIMIT),
        db::presence::online_count(&state.db),
        social::house_pnl(&state.db),
    )?;

    let winnings_available = match treasury::status(state, Amount::ZERO).await {
        Ok(status) => status
            .balance
            .map(|balance| (balance - status.liabilities).max(Amount::ZERO)),
        Err(error) => {
            tracing::debug!(%error, "social feed treasury status failed");
            None
        }
    };

    Ok(SocialFeed {
        roll_stats: RollStatsView::from(&stats),
        recent_games: recent_games.iter().map(RecentGame::from).collect(),
        leaderboard: Leaderboard {
            winners: winners.iter().map(Into::into).collect(),
            losers: losers.iter().map(Into::into).collect(),
        },
        online_count: online_count.min(i64::from(i32::MAX)) as i32,
        house_pnl,
        winnings_available,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn feed(online_count: i32) -> SocialFeed {
        SocialFeed {
            roll_stats: RollStatsView {
                wins: 0,
                losses: 0,
                up: 0,
                down: 0,
                side: 0,
            },
            recent_games: Vec::new(),
            leaderboard: Leaderboard {
                winners: Vec::new(),
                losers: Vec::new(),
            },
            online_count,
            house_pnl: Amount::ZERO,
            winnings_available: None,
        }
    }

    #[tokio::test]
    async fn late_subscribers_receive_the_latest_snapshot() {
        let hub = SocialFeedHub::new();
        hub.publish(feed(3));

        let receiver = hub.subscribe();
        assert_eq!(receiver.borrow().as_ref().unwrap().online_count, 3);
    }

    #[tokio::test]
    async fn existing_subscribers_are_notified() {
        let hub = SocialFeedHub::new();
        let mut receiver = hub.subscribe();
        hub.publish(feed(7));

        receiver.changed().await.unwrap();
        assert_eq!(
            receiver.borrow_and_update().as_ref().unwrap().online_count,
            7
        );
    }
}
