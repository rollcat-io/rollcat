use std::sync::Arc;

use async_graphql::{Context, ID, Object};
use uuid::Uuid;

use crate::{
    amount::Amount,
    auth::{self, AuthContext, require_admin, require_user},
    config::SOL_DECIMALS,
    db::{self, admin, fees, games, leaderboard, presence, referrals, social},
    error::{AppError, AppResult, GqlResult},
    game,
    graphql::types::{
        AdminOverview, AdminTotalsView, Game, GameStateResult, Health, Leaderboard, Market,
        PublicConfig, RecentGame, ReferralInfoView, ReferralPreviewView, RollStatsView, ServerInfo,
        Session, SessionUser, TreasuryStatusView,
    },
    state::AppState,
};

#[derive(Default)]
pub struct Query;

#[Object]
impl Query {
    async fn health(&self) -> Health {
        Health {
            status: "ok".to_string(),
            version: env!("CARGO_PKG_VERSION").to_string(),
        }
    }

    async fn server_info(&self, ctx: &Context<'_>) -> GqlResult<ServerInfo> {
        Ok(ServerInfo::from_config(&app_state(ctx)?.config))
    }

    async fn config(&self, ctx: &Context<'_>) -> GqlResult<PublicConfig> {
        let state = app_state(ctx)?;
        let status = crate::treasury::status(state, Amount::ZERO).await?;
        let withdraw_fee_bps =
            fees::withdraw_fee_bps(&state.db, state.config.initial_withdraw_fee_bps as i32).await?;
        let referral_fee_bps =
            fees::referral_fee_bps(&state.db, state.config.initial_referral_fee_bps as i32).await?;
        Ok(PublicConfig {
            duration_seconds: state.config.game_duration_seconds as i32,
            stake_amount: state.config.stake_amount,
            min_withdraw_amount: state.config.min_withdraw_amount,
            withdraw_fee: state.config.withdraw_fee,
            withdraw_fee_bps,
            referral_fee_bps,
            network: state.config.network,
            treasury_address: status.address.clone(),
            public_rpc_url: state.config.public_rpc_url.clone(),
            decimals: i32::from(SOL_DECIMALS),
            play_enabled: status.play_enabled,
            play_disabled_reason: status.reason,
        })
    }

    async fn me(&self, ctx: &Context<'_>) -> GqlResult<Option<Session>> {
        let state = app_state(ctx)?;
        let auth = auth_context(ctx)?;
        let Some(claims) = auth.claims.as_ref() else {
            return Ok(None);
        };
        if let Some(user) = auth::resolve_user(state, auth).await? {
            return Ok(Some(Session {
                user: (&user).into(),
                is_admin: auth::is_admin(&state.config, &user),
            }));
        }

        let (wallet, seed) = match &claims.subject {
            auth::token::SessionSubject::Wallet(wallet) => {
                (Some(wallet.clone()), auth::display_seed(claims))
            }
            auth::token::SessionSubject::Guest(_) => (None, auth::display_seed(claims)),
            auth::token::SessionSubject::User(_) => {
                return Ok(None);
            }
        };
        Ok(Some(Session {
            user: SessionUser::unregistered(wallet, &seed),
            is_admin: false,
        }))
    }

    /// Public lookup used by the invite landing page and Open Graph images.
    async fn referral_preview(
        &self,
        ctx: &Context<'_>,
        code: String,
        gift: Option<String>,
    ) -> GqlResult<Option<ReferralPreviewView>> {
        let state = app_state(ctx)?;
        let code = code.trim();
        if code.is_empty() {
            return Ok(None);
        }
        if code.len() > 64 {
            return Err(AppError::bad_request("That invite code is too long").into());
        }
        let gift = gift
            .as_deref()
            .map(str::trim)
            .filter(|gift| !gift.is_empty());
        if gift.is_some_and(|gift| gift.len() > 64) {
            return Err(AppError::bad_request("That gift code is too long").into());
        }
        Ok(referrals::preview(&state.db, code, gift)
            .await?
            .map(Into::into))
    }

    async fn referral_info(&self, ctx: &Context<'_>) -> GqlResult<ReferralInfoView> {
        let state = app_state(ctx)?;
        let user = require_user(state, auth_context(ctx)?).await?;
        let fee_bps =
            fees::referral_fee_bps(&state.db, state.config.initial_referral_fee_bps as i32).await?;
        let info = referrals::info(&state.db, &user).await?;
        Ok(ReferralInfoView {
            code: info.code,
            fee_bps,
            referred: info.referred.min(i64::from(i32::MAX)) as i32,
            sol_earned: info.sol_earned,
            cat_earned: info.cat_earned,
            gift_invites: info.gift_invites.iter().map(Into::into).collect(),
        })
    }

    async fn leaderboard(&self, ctx: &Context<'_>) -> GqlResult<Leaderboard> {
        let state = app_state(ctx)?;
        let (winners, losers) = tokio::join!(
            leaderboard::winners(&state.db, 5),
            leaderboard::losers(&state.db, 5)
        );
        Ok(Leaderboard {
            winners: winners?.iter().map(Into::into).collect(),
            losers: losers?.iter().map(Into::into).collect(),
        })
    }

    async fn recent_games(
        &self,
        ctx: &Context<'_>,
        limit: Option<i32>,
    ) -> GqlResult<Vec<RecentGame>> {
        let state = app_state(ctx)?;
        let limit = i64::from(limit.unwrap_or(14).clamp(1, 100));
        Ok(social::recent_games(&state.db, limit)
            .await?
            .iter()
            .map(Into::into)
            .collect())
    }

    async fn roll_stats(&self, ctx: &Context<'_>) -> GqlResult<RollStatsView> {
        let state = app_state(ctx)?;
        Ok(RollStatsView::from(&social::roll_stats(&state.db).await?))
    }

    async fn online_count(&self, ctx: &Context<'_>) -> GqlResult<i32> {
        let state = app_state(ctx)?;
        let count = presence::online_count(&state.db).await?;
        Ok(count.min(i64::from(i32::MAX)) as i32)
    }

    async fn house_pnl(&self, ctx: &Context<'_>) -> GqlResult<Amount> {
        let state = app_state(ctx)?;
        Ok(social::house_pnl(&state.db).await?)
    }

    async fn winnings_available(&self, ctx: &Context<'_>) -> GqlResult<Option<Amount>> {
        let state = app_state(ctx)?;
        let status = crate::treasury::status(state, Amount::ZERO).await?;
        Ok(status.surplus)
    }

    async fn market(&self, ctx: &Context<'_>, limit: Option<i32>) -> GqlResult<Market> {
        let state = app_state(ctx)?;
        let limit = i64::from(limit.unwrap_or(180));
        match state.market.market(limit).await {
            Ok(snapshot) => Ok(Market {
                candles: snapshot.candles.iter().map(Into::into).collect(),
                source: snapshot.source.to_string(),
                server_now_ms: now_ms(),
            }),
            Err(error) => {
                tracing::warn!(%error, "market query failed");
                Ok(Market {
                    candles: Vec::new(),
                    source: "unavailable".to_string(),
                    server_now_ms: now_ms(),
                })
            }
        }
    }

    async fn pending_game(&self, ctx: &Context<'_>) -> GqlResult<Option<Game>> {
        let state = app_state(ctx)?;
        let auth = auth_context(ctx)?;
        if auth.claims.is_none() {
            return Ok(None);
        }
        let Some(user) = auth::resolve_user(state, auth).await? else {
            return Ok(None);
        };
        Ok(db::games::pending_for_user(&state.db, user.id)
            .await?
            .as_ref()
            .map(|row| game_view(state, row)))
    }

    async fn game(&self, ctx: &Context<'_>, id: ID) -> GqlResult<GameStateResult> {
        let state = app_state(ctx)?;
        let user = require_user(state, auth_context(ctx)?).await?;
        let id = Uuid::parse_str(&id.0).map_err(|_| AppError::not_found("Game not found"))?;
        let game = games::get_for_user(&state.db, id, user.id)
            .await?
            .ok_or_else(|| AppError::not_found("Game not found"))?;

        let settlement = game::settle_if_due(state, game).await?;
        let current = db::users::get_by_id(&state.db, user.id)
            .await?
            .unwrap_or(user);

        Ok(GameStateResult {
            game: game_view(state, &settlement.game),
            balance: current.balance + current.cat_balance,
            sol_balance: current.balance,
            cat_balance: current.cat_balance,
            server_now_ms: now_ms(),
            retry_after_ms: settlement
                .retry_after_ms
                .map(|value| value.min(i64::from(i32::MAX)) as i32),
        })
    }

    async fn admin_overview(&self, ctx: &Context<'_>) -> GqlResult<AdminOverview> {
        let state = app_state(ctx)?;
        require_admin(state, auth_context(ctx)?).await?;
        let snapshot = admin::snapshot(&state.db).await?;
        let treasury = crate::treasury::status(state, Amount::ZERO).await?;

        Ok(AdminOverview {
            totals: AdminTotalsView::from(&snapshot.totals),
            recent_games: snapshot.recent_games.iter().map(Into::into).collect(),
            recent_deposits: snapshot.recent_deposits.iter().map(Into::into).collect(),
            recent_withdrawals: snapshot.recent_withdrawals.iter().map(Into::into).collect(),
            treasury: TreasuryStatusView::from(&treasury),
        })
    }
}

pub(crate) fn game_view(state: &AppState, row: &db::GameRow) -> Game {
    let token = auth::token::create_game_subscription_token(
        &row.id.to_string(),
        &state.config.auth_secret,
        60 * 60 * 24,
        chrono::Utc::now().timestamp(),
    );
    Game::from_row(row, token)
}

pub(crate) fn app_state<'a>(ctx: &'a Context<'_>) -> AppResult<&'a AppState> {
    ctx.data::<Arc<AppState>>()
        .map(Arc::as_ref)
        .map_err(|error| AppError::internal(anyhow::anyhow!(error.message)))
}

pub(crate) fn auth_context<'a>(ctx: &'a Context<'_>) -> AppResult<&'a AuthContext> {
    ctx.data::<AuthContext>()
        .map_err(|error| AppError::internal(anyhow::anyhow!(error.message)))
}

pub(crate) fn now_ms() -> f64 {
    chrono::Utc::now().timestamp_millis() as f64
}
