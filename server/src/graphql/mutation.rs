use async_graphql::{Context, Object};

use crate::{
    amount::Amount,
    auth::{
        self, require_admin, require_user, require_wallet,
        token::create_session_token,
        wallet::{is_valid_wallet, verify_signature},
    },
    db::{
        self,
        deposits::{self, DepositOutcome},
        fees, gifts, nonces, presence, referrals,
        withdrawals::{self},
    },
    error::{AppError, GqlResult, gql_err},
    game,
    graphql::{
        query::{app_state, auth_context, game_view, now_ms},
        types::{
            AuthPayload, DepositResult, GiftInviteResult, GiftInviteView, LoginChallenge,
            PlayResult, SessionUser, TreasuryStatusView, WithdrawResult,
        },
    },
};

#[derive(Default)]
pub struct Mutation;

#[Object]
impl Mutation {
    async fn login_challenge(
        &self,
        ctx: &Context<'_>,
        wallet: String,
    ) -> GqlResult<LoginChallenge> {
        let state = app_state(ctx)?;
        if !is_valid_wallet(&wallet) {
            return gql_err(AppError::bad_request("Invalid Solana wallet address"));
        }
        let challenge = nonces::create(
            &state.db,
            &wallet,
            &state.config.auth_domain,
            state.config.session_ttl_seconds,
        )
        .await?;
        Ok(LoginChallenge {
            nonce: challenge.nonce,
            message: challenge.message,
            expires_at: challenge.expires_at.into(),
        })
    }

    async fn login(
        &self,
        ctx: &Context<'_>,
        wallet: String,
        nonce: String,
        signature: String,
        referral_code: Option<String>,
    ) -> GqlResult<AuthPayload> {
        let state = app_state(ctx)?;
        if !is_valid_wallet(&wallet) {
            return gql_err(AppError::bad_request("Invalid Solana wallet address"));
        }

        let message = nonces::consume(&state.db, &nonce, &wallet)
            .await?
            .ok_or_else(|| {
                AppError::Unauthenticated("Login challenge expired. Try again.".to_string())
            })?;

        if !verify_signature(&wallet, &message, &signature) {
            return gql_err(AppError::Unauthenticated(
                "Wallet signature verification failed".to_string(),
            ));
        }

        let existing = db::users::get_by_wallet(&state.db, &wallet).await?;
        let referral = match referral_code.as_deref() {
            Some(code) if existing.is_none() => referrals::resolve(&state.db, code).await?,
            _ => None,
        };
        let user = referrals::login_wallet(&state.db, &wallet, referral).await?;
        Ok(auth_payload(state, user))
    }

    /// Creates a walletless account so new players can try the game with
    /// catSOL from a gift invite.
    async fn guest(
        &self,
        ctx: &Context<'_>,
        referral_code: Option<String>,
    ) -> GqlResult<AuthPayload> {
        let state = app_state(ctx)?;
        let referral = match referral_code.as_deref() {
            Some(code) => referrals::resolve(&state.db, code).await?,
            None => None,
        };
        let user = referrals::create_guest(&state.db, referral).await?;
        Ok(auth_payload(state, user))
    }

    /// Links a wallet to the current guest account. The wallet cannot already
    /// belong to another player.
    async fn link_wallet(
        &self,
        ctx: &Context<'_>,
        wallet: String,
        nonce: String,
        signature: String,
    ) -> GqlResult<AuthPayload> {
        let state = app_state(ctx)?;
        if !is_valid_wallet(&wallet) {
            return gql_err(AppError::bad_request("Invalid Solana wallet address"));
        }

        let message = nonces::consume(&state.db, &nonce, &wallet)
            .await?
            .ok_or_else(|| {
                AppError::Unauthenticated("Login challenge expired. Try again.".to_string())
            })?;
        if !verify_signature(&wallet, &message, &signature) {
            return gql_err(AppError::Unauthenticated(
                "Wallet signature verification failed".to_string(),
            ));
        }

        let user = require_user(state, auth_context(ctx)?).await?;
        let linked = referrals::link_wallet(&state.db, user.id, &wallet).await?;
        Ok(auth_payload(state, linked))
    }

    async fn update_profile(
        &self,
        ctx: &Context<'_>,
        name: String,
        avatar: Option<String>,
    ) -> GqlResult<SessionUser> {
        let state = app_state(ctx)?;
        let user = require_user(state, auth_context(ctx)?).await?;
        let name = crate::profile::normalize_name(&name).map_err(AppError::bad_request)?;
        if db::gifts::name_taken(&state.db, &name).await? {
            return gql_err(AppError::bad_request("That username is already taken"));
        }
        let change = crate::profile::parse_avatar_change(avatar.as_deref())
            .map_err(AppError::bad_request)?;
        let avatar_id = match change {
            crate::profile::AvatarChange::Keep => user.avatar_id.clone(),
            crate::profile::AvatarChange::Clear => None,
            crate::profile::AvatarChange::Replace(image) => {
                let id = crate::profile::avatar_id(&image.bytes);
                db::avatars::store(&state.db, &id, image.content_type, &image.bytes).await?;
                Some(id)
            }
        };

        let updated = db::users::update_profile(&state.db, user.id, &name, avatar_id)
            .await
            .map_err(|error| {
                if db::users::is_unique_violation(&error) {
                    AppError::bad_request("That username is already taken")
                } else {
                    error.into()
                }
            })?;
        Ok((&updated).into())
    }

    async fn play(&self, ctx: &Context<'_>, direction: db::Direction) -> GqlResult<PlayResult> {
        let state = app_state(ctx)?;
        let user = require_user(state, auth_context(ctx)?).await?;

        let prospective = Amount(state.config.stake_amount.get().saturating_mul(2));
        let treasury = crate::treasury::status(state, prospective).await?;
        if !treasury.play_enabled {
            return gql_err(AppError::Disabled(
                treasury
                    .reason
                    .unwrap_or(crate::treasury::PlayDisabledReason::Paused),
            ));
        }

        let created = game::create_game(state, &user, direction).await?;
        Ok(PlayResult {
            game: game_view(state, &created.game),
            balance: created.balance,
            sol_balance: created.sol_balance,
            cat_balance: created.cat_balance,
            server_now_ms: now_ms(),
        })
    }

    async fn verify_deposit(
        &self,
        ctx: &Context<'_>,
        signature: String,
    ) -> GqlResult<DepositResult> {
        let state = app_state(ctx)?;
        let user = require_user(state, auth_context(ctx)?).await?;
        let wallet = require_wallet(&user, "deposit")?.to_string();
        let signature = signature.trim();
        if signature.is_empty() {
            return gql_err(AppError::bad_request("Transaction signature is required"));
        }

        let verified =
            crate::solana::verify_deposit(&state.config, &state.solana, signature, &wallet).await?;

        let outcome = deposits::record(
            &state.db,
            user.id,
            &wallet,
            signature,
            verified.amount,
            verified.block_time,
        )
        .await?;

        state.solana.invalidate_balances(None).await;

        let current = db::users::get_by_id(&state.db, user.id)
            .await?
            .unwrap_or(user);

        Ok(match outcome {
            DepositOutcome::Credited { amount, balance } => DepositResult {
                signature: signature.to_string(),
                amount,
                balance: balance + current.cat_balance,
                sol_balance: balance,
                cat_balance: current.cat_balance,
                already_credited: false,
            },
            DepositOutcome::AlreadyCredited { amount, balance } => DepositResult {
                signature: signature.to_string(),
                amount,
                balance: balance + current.cat_balance,
                sol_balance: balance,
                cat_balance: current.cat_balance,
                already_credited: true,
            },
        })
    }

    async fn withdraw(
        &self,
        ctx: &Context<'_>,
        amount: Amount,
        destination: Option<String>,
    ) -> GqlResult<WithdrawResult> {
        let state = app_state(ctx)?;
        let user = require_user(state, auth_context(ctx)?).await?;
        let wallet = require_wallet(&user, "withdraw")?.to_string();

        let minimum = state.config.min_withdraw_amount;
        if amount < minimum {
            return gql_err(AppError::bad_request(format!(
                "Minimum withdrawal is {} SOL",
                crate::config::lamports_to_sol(minimum.get())
            )));
        }
        if amount > user.balance {
            return gql_err(AppError::bad_request(
                "Withdrawal is larger than your balance",
            ));
        }
        if state
            .config
            .treasury_private_key
            .as_deref()
            .and_then(crate::solana::wallet::parse_keypair)
            .is_none()
        {
            return gql_err(AppError::unavailable(
                "Withdrawals are temporarily unavailable",
            ));
        }

        let destination = destination
            .as_deref()
            .map(str::trim)
            .filter(|destination| !destination.is_empty())
            .unwrap_or(&wallet)
            .to_string();

        // The player pays their own on-chain costs: the fee is withheld from
        // the withdrawal and only the net amount is transferred. The live fee
        // lives in the database so admins can change it without a restart.
        let fee_bps =
            fees::withdraw_fee_bps(&state.db, state.config.initial_withdraw_fee_bps as i32).await?;
        let fee = state.config.withdrawal_fee(amount, fee_bps);
        let net = amount - fee;
        if net <= Amount::ZERO {
            return gql_err(AppError::bad_request(
                "Withdrawal is too small to cover the fee",
            ));
        }

        let Some(reserved) = withdrawals::reserve(&state.db, user.id, &destination, amount).await?
        else {
            return gql_err(AppError::bad_request(
                "Not enough balance for that withdrawal",
            ));
        };

        let broadcast = match crate::solana::send_sol_from_treasury(
            &state.config,
            &state.solana,
            &destination,
            net,
        )
        .await
        {
            Ok(broadcast) => broadcast,
            Err(error) => {
                refund_or_log(state, user.id, reserved.id, amount, &error.to_string()).await;
                return gql_err(error);
            }
        };

        if broadcast.failed {
            let message = "The withdrawal failed on-chain. Your balance was refunded.";
            refund_or_log(state, user.id, reserved.id, amount, message).await;
            return gql_err(AppError::unavailable(message));
        }

        withdrawals::mark_sent(
            &state.db,
            reserved.id,
            &broadcast.signature,
            broadcast.confirmed,
        )
        .await?;

        let current = db::users::get_by_id(&state.db, user.id)
            .await?
            .unwrap_or(user);

        Ok(WithdrawResult {
            signature: broadcast.signature,
            confirmed: broadcast.confirmed,
            amount,
            fee,
            net,
            balance: reserved.balance + current.cat_balance,
            sol_balance: reserved.balance,
            cat_balance: current.cat_balance,
        })
    }

    async fn create_gift_invite(
        &self,
        ctx: &Context<'_>,
        code: String,
        amount: Amount,
    ) -> GqlResult<GiftInviteResult> {
        let state = app_state(ctx)?;
        let user = require_user(state, auth_context(ctx)?).await?;
        let (updated, invite) = gifts::create(&state.db, &user, &code, amount).await?;
        Ok(GiftInviteResult {
            invite: GiftInviteView {
                code: invite.code.clone(),
                amount: invite.amount,
                claimed: invite.claimed_by.is_some(),
                claimed_by: None,
                created_at: invite.created_at.into(),
            },
            balance: updated.balance + updated.cat_balance,
            sol_balance: updated.balance,
            cat_balance: updated.cat_balance,
        })
    }

    async fn set_game_enabled(
        &self,
        ctx: &Context<'_>,
        enabled: bool,
    ) -> GqlResult<TreasuryStatusView> {
        let state = app_state(ctx)?;
        require_admin(state, auth_context(ctx)?).await?;
        let status = crate::treasury::setting_game_enabled(state, enabled).await?;
        Ok(TreasuryStatusView::from(&status))
    }

    async fn set_withdraw_fee_bps(&self, ctx: &Context<'_>, bps: i32) -> GqlResult<i32> {
        let state = app_state(ctx)?;
        require_admin(state, auth_context(ctx)?).await?;
        if bps < 0 || i128::from(bps) > crate::config::MAX_BPS {
            return gql_err(AppError::bad_request(format!(
                "The withdrawal fee must be between 0 and {} basis points",
                crate::config::MAX_BPS
            )));
        }
        fees::set_withdraw_fee_bps(&state.db, bps).await?;
        Ok(bps)
    }

    async fn set_referral_fee_bps(&self, ctx: &Context<'_>, bps: i32) -> GqlResult<i32> {
        let state = app_state(ctx)?;
        require_admin(state, auth_context(ctx)?).await?;
        if bps < 0 || i128::from(bps) > crate::config::MAX_BPS {
            return gql_err(AppError::bad_request(format!(
                "The referral fee must be between 0 and {} basis points",
                crate::config::MAX_BPS
            )));
        }
        fees::set_referral_fee_bps(&state.db, bps).await?;
        Ok(bps)
    }

    async fn heartbeat(&self, ctx: &Context<'_>, visitor_id: String) -> GqlResult<bool> {
        let state = app_state(ctx)?;
        if !is_valid_visitor_id(&visitor_id) {
            return Ok(false);
        }
        presence::touch(&state.db, &visitor_id).await?;
        Ok(true)
    }
}

fn auth_payload(state: &crate::state::AppState, user: db::UserRow) -> AuthPayload {
    let is_admin = auth::is_admin(&state.config, &user);
    let token = create_session_token(
        user.id,
        &state.config.auth_secret,
        state.config.session_ttl_seconds,
        chrono::Utc::now().timestamp(),
    );
    AuthPayload {
        token,
        user: (&user).into(),
        is_admin,
    }
}

fn is_valid_visitor_id(value: &str) -> bool {
    (8..=64).contains(&value.len())
        && value
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
}

async fn refund_or_log(
    state: &crate::state::AppState,
    user_id: i64,
    id: uuid::Uuid,
    amount: Amount,
    reason: &str,
) {
    if let Err(error) = withdrawals::refund(&state.db, user_id, id, amount, reason).await {
        tracing::error!(%error, %id, "failed to refund a withdrawal");
    }
}
