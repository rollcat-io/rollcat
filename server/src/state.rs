use std::sync::Arc;

use anyhow::{Context, Result};
use sqlx::{PgPool, postgres::PgPoolOptions};

use crate::{config::Config, market::PriceFeed, social_feed::SocialFeedHub, solana::SolanaClient};

pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
    pub market: Arc<PriceFeed>,
    pub solana: Arc<SolanaClient>,
    pub social_feed: Arc<SocialFeedHub>,
}

impl AppState {
    pub async fn connect(config: Arc<Config>) -> Result<Arc<Self>> {
        let db = PgPoolOptions::new()
            .max_connections(16)
            .acquire_timeout(std::time::Duration::from_secs(5))
            .connect(&config.database_url)
            .await
            .context("failed to connect to Postgres")?;

        sqlx::migrate!("./migrations")
            .run(&db)
            .await
            .context("failed to run database migrations")?;

        crate::db::fees::seed_withdraw_fee_bps(&db, config.initial_withdraw_fee_bps as i32)
            .await
            .context("failed to seed the withdrawal fee")?;
        crate::db::fees::seed_referral_fee_bps(&db, config.initial_referral_fee_bps as i32)
            .await
            .context("failed to seed the referral fee")?;

        let market = PriceFeed::new(config.request_timeout)?;
        market.spawn_ingester();
        let solana = SolanaClient::new(config.rpc_url.clone(), config.request_timeout)?;
        let social_feed = SocialFeedHub::new();

        let state = Arc::new(Self {
            db,
            config,
            market,
            solana,
            social_feed,
        });
        crate::social_feed::spawn(&state);

        let cleanup_db = state.db.clone();
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(std::time::Duration::from_secs(300));
            interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                interval.tick().await;
                match crate::db::nonces::cleanup_expired(&cleanup_db).await {
                    Ok(0) => {}
                    Ok(removed) => tracing::debug!(removed, "removed expired login nonces"),
                    Err(error) => tracing::warn!(%error, "login nonce cleanup failed"),
                }
            }
        });

        let settler_state = Arc::clone(&state);
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(std::time::Duration::from_secs(1));
            interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                interval.tick().await;
                match crate::db::games::pending_due(&settler_state.db, 8).await {
                    Ok(games) => {
                        for game in games {
                            if let Err(error) =
                                crate::game::settle_if_due(&settler_state, game).await
                            {
                                tracing::warn!(%error, "background settlement failed");
                            }
                        }
                    }
                    Err(error) => tracing::warn!(%error, "pending game lookup failed"),
                }
            }
        });

        Ok(state)
    }
}
