pub mod amount;
pub mod auth;
pub mod config;
pub mod db;
pub mod error;
pub mod game;
pub mod graphql;
pub mod http;
pub mod market;
pub mod names;
pub mod profile;
pub mod reconcile;
pub mod social_feed;
pub mod solana;
pub mod state;
pub mod treasury;

use std::sync::Arc;

use anyhow::Result;
use tracing_subscriber::EnvFilter;

use crate::{config::Config, http::new_api, state::AppState};

pub async fn run() -> Result<()> {
    load_local_env();
    init_tracing();

    let config = Config::from_env()?;
    let bind_addr = config.bind_addr;
    let state = AppState::connect(config).await?;
    let api = new_api(Arc::clone(&state));

    let listener = tokio::net::TcpListener::bind(bind_addr).await?;
    tracing::info!(%bind_addr, "rollcat GraphQL API listening");

    axum::serve(listener, http::router(api))
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

/// Loads `server/.env` regardless of the directory the binary is started from.
/// Real process environment variables always win.
fn load_local_env() {
    let manifest_env = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(".env");
    let _ = dotenvy::from_path(manifest_env);
    let _ = dotenvy::dotenv();
}

fn init_tracing() {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| "info,rollcat_server=debug,tower_http=info".into());
    let _ = tracing_subscriber::fmt().with_env_filter(filter).try_init();
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut signal) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            signal.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}
