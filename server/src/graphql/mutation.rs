use std::str::FromStr;

use async_graphql::{Context, ID, Object};
use solana_sdk::pubkey::Pubkey;
use uuid::Uuid;

use crate::{
    amount::Amount,
    auth::{
        self, require_admin, require_registered_wallet, require_user,
        token::{
            SessionClaims, SessionSubject, create_guest_session_token, create_user_session_token,
            create_wallet_session_token,
        },
        wallet::{is_valid_wallet, verify_signature},
    },
    db::{
        self, WithdrawalRow, WithdrawalStatus,
        deposits::{self, DepositOutcome},
        fees, gifts, nonces, presence, referrals,
        withdrawals::{self, ReserveOutcome},
    },
    error::{AppError, GqlResult, gql_err},
    game,
    graphql::{
        query::{app_state, auth_context, game_view, now_ms},
        types::{
            AdminWithdrawal, AuthPayload, DepositResult, GiftInviteResult, GiftInviteView,
            LoginChallenge, PlayResult, SessionUser, TreasuryStatusView, WithdrawResult,
        },
    },
    solana::BroadcastOutcome,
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
            state.config.login_nonce_ttl_seconds,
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
        gift_code: Option<String>,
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

        if let Some(existing) = db::users::get_by_wallet(&state.db, &wallet).await? {
            return Ok(user_payload(state, existing));
        }

        // The admin wallet must be able to reach `/admin` without making a
        // deposit, so it is the one identity allowed to materialize at login.
        if state.config.admin_wallet.as_deref() == Some(wallet.as_str()) {
            let user = referrals::register_wallet(&state.db, &wallet, None).await?;
            return Ok(user_payload(state, user));
        }

        let referral =
            resolve_referral(state, referral_code.as_deref(), gift_code.as_deref()).await?;
        if let Some(referral) = referral {
            if referral.gift.is_some() {
                let user = referrals::login_wallet(&state.db, &wallet, Some(referral)).await?;
                return Ok(user_payload(state, user));
            }
            return Ok(wallet_payload(state, &wallet, Some(referral.referrer_id)));
        }

        // No users row yet: the wallet session stays unregistered until its
        // first deposit, so browsing does not create DB rows or avatars.
        Ok(wallet_payload(state, &wallet, None))
    }

    /// Creates a walletless session for browsing. No account exists until the
    /// guest claims a gift; otherwise the identity lives only in the signed
    /// session token and the client renders a deterministic profile.
    async fn guest(
        &self,
        ctx: &Context<'_>,
        referral_code: Option<String>,
        gift_code: Option<String>,
    ) -> GqlResult<AuthPayload> {
        let state = app_state(ctx)?;
        let guest_id = Uuid::new_v4().to_string();
        let referral =
            resolve_referral(state, referral_code.as_deref(), gift_code.as_deref()).await?;

        if let Some(referral) = referral {
            if referral.gift.is_some() {
                let seed = format!("guest:{guest_id}");
                let user = referrals::create_guest(&state.db, &seed, Some(referral)).await?;
                return Ok(user_payload(state, user));
            }
            return Ok(guest_payload(state, &guest_id, Some(referral.referrer_id)));
        }

        Ok(guest_payload(state, &guest_id, None))
    }

    /// Links a wallet to the current guest or wallet-only session. Registered
    /// guests are updated in Postgres; unregistered guests receive an upgraded
    /// wallet session with no row created.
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

        let auth = auth_context(ctx)?;
        let claims = auth
            .claims
            .as_ref()
            .ok_or_else(|| AppError::Unauthenticated("Log in to continue".to_string()))?;

        match &claims.subject {
            SessionSubject::User(id) => {
                let linked = referrals::link_wallet(&state.db, *id, &wallet).await?;
                Ok(user_payload(state, linked))
            }
            SessionSubject::Guest(_) => {
                if db::users::get_by_wallet(&state.db, &wallet)
                    .await?
                    .is_some()
                {
                    return gql_err(AppError::bad_request(
                        "That wallet already has a ROLLCAT account",
                    ));
                }
                Ok(wallet_payload(state, &wallet, claims.referrer_id))
            }
            SessionSubject::Wallet(current) if current == &wallet => {
                Ok(wallet_payload(state, &wallet, claims.referrer_id))
            }
            SessionSubject::Wallet(_) => gql_err(AppError::bad_request(
                "This session is already linked to a different wallet",
            )),
        }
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
        if auth::is_admin(&state.config, &user) {
            return gql_err(AppError::Forbidden("Admins cannot play games".to_string()));
        }

        let treasury = crate::treasury::status(state, Amount::ZERO).await?;
        if !treasury.play_enabled {
            return gql_err(AppError::Disabled(
                treasury
                    .reason
                    .unwrap_or(crate::treasury::PlayDisabledReason::Paused),
            ));
        }
        let treasury_balance = treasury.balance.ok_or_else(|| {
            AppError::Disabled(crate::treasury::PlayDisabledReason::RpcUnavailable)
        })?;

        let created = game::create_game(state, &user, direction, treasury_balance).await?;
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
        let auth = auth_context(ctx)?;
        let claims = auth
            .claims
            .as_ref()
            .ok_or_else(|| AppError::Unauthenticated("Log in to continue".to_string()))?;

        let wallet = match &claims.subject {
            SessionSubject::Wallet(wallet) => wallet.clone(),
            SessionSubject::User(id) => {
                let user = db::users::get_by_id(&state.db, *id).await?.ok_or_else(|| {
                    AppError::Unauthenticated("Session expired. Log in again.".to_string())
                })?;
                auth::require_wallet(&user, "deposit")?.to_string()
            }
            SessionSubject::Guest(_) => {
                return gql_err(AppError::bad_request("Connect a wallet before depositing"));
            }
        };

        let signature = signature.trim();
        if signature.is_empty() {
            return gql_err(AppError::bad_request("Transaction signature is required"));
        }

        let verified =
            crate::solana::verify_deposit(&state.config, &state.solana, signature, &wallet).await?;

        let user = match &claims.subject {
            SessionSubject::User(id) => {
                db::users::get_by_id(&state.db, *id).await?.ok_or_else(|| {
                    AppError::Unauthenticated("Session expired. Log in again.".to_string())
                })?
            }
            SessionSubject::Wallet(wallet) => {
                if let Some(existing) = db::users::get_by_wallet(&state.db, wallet).await? {
                    existing
                } else {
                    referrals::register_wallet(&state.db, wallet, auth.referral_id()).await?
                }
            }
            SessionSubject::Guest(_) => unreachable!("guest wallets are rejected above"),
        };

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
        let user_view: SessionUser = (&current).into();

        Ok(match outcome {
            DepositOutcome::Credited { amount, balance } => DepositResult {
                signature: signature.to_string(),
                amount,
                balance: balance + current.cat_balance,
                sol_balance: balance,
                cat_balance: current.cat_balance,
                already_credited: false,
                user: user_view,
            },
            DepositOutcome::AlreadyCredited { amount, balance } => DepositResult {
                signature: signature.to_string(),
                amount,
                balance: balance + current.cat_balance,
                sol_balance: balance,
                cat_balance: current.cat_balance,
                already_credited: true,
                user: user_view,
            },
        })
    }

    async fn withdraw(
        &self,
        ctx: &Context<'_>,
        amount: Amount,
        destination: Option<String>,
        request_id: Option<String>,
    ) -> GqlResult<WithdrawResult> {
        let state = app_state(ctx)?;
        let (user, wallet) =
            require_registered_wallet(state, auth_context(ctx)?, "withdraw").await?;

        if !crate::treasury::deposits_enabled(&state.config) {
            return gql_err(AppError::unavailable(
                "Withdrawals are disabled until the treasury signing key is configured and matches the deposit address",
            ));
        }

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

        let destination = destination
            .as_deref()
            .map(str::trim)
            .filter(|destination| !destination.is_empty())
            .unwrap_or(&wallet)
            .to_string();
        if Pubkey::from_str(&destination).is_err() {
            return gql_err(AppError::bad_request("Invalid destination wallet"));
        }

        let request_id = request_id
            .as_deref()
            .map(str::trim)
            .filter(|request_id| !request_id.is_empty());
        if let Some(request_id) = request_id
            && (request_id.len() > 128 || request_id.chars().any(char::is_control))
        {
            return gql_err(AppError::bad_request("Invalid withdrawal request id"));
        }

        let fee_bps =
            fees::withdraw_fee_bps(&state.db, state.config.initial_withdraw_fee_bps as i32).await?;
        let fee = state.config.withdrawal_fee(amount, fee_bps);
        let net = amount - fee;
        if net <= Amount::ZERO {
            return gql_err(AppError::bad_request(
                "Withdrawal is too small to cover the fee",
            ));
        }

        let reserved = match withdrawals::reserve(
            &state.db,
            user.id,
            &destination,
            amount,
            fee,
            net,
            request_id,
        )
        .await?
        {
            ReserveOutcome::Insufficient => {
                return gql_err(AppError::bad_request(
                    "Not enough balance for that withdrawal",
                ));
            }
            ReserveOutcome::Existing(existing) => {
                if existing.amount != amount || existing.wallet != destination {
                    return gql_err(AppError::bad_request(
                        "That withdrawal request id was used with different details",
                    ));
                }
                let current = db::users::get_by_id(&state.db, user.id)
                    .await?
                    .unwrap_or(user);
                return Ok(withdraw_result_from_row(
                    &existing,
                    current.balance,
                    current.cat_balance,
                ));
            }
            ReserveOutcome::Created(reserved) => reserved,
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

        let signature = Some(broadcast.signature.clone());
        let last_valid_block_height = broadcast
            .last_valid_block_height
            .and_then(|height| i64::try_from(height).ok());

        match broadcast.outcome {
            BroadcastOutcome::Confirmed => {
                withdrawals::mark_broadcast(
                    &state.db,
                    reserved.id,
                    &broadcast.signature,
                    true,
                    last_valid_block_height,
                    None,
                )
                .await?;
            }
            BroadcastOutcome::Failed => {
                let message = "The withdrawal failed on-chain. Your balance was refunded.";
                refund_or_log(state, user.id, reserved.id, amount, message).await;
                return gql_err(AppError::unavailable(message));
            }
            BroadcastOutcome::Expired => {
                let message = "The withdrawal transaction expired before confirming. Your balance was refunded.";
                refund_or_log(state, user.id, reserved.id, amount, message).await;
                return gql_err(AppError::unavailable(message));
            }
            BroadcastOutcome::TimedOut => {
                withdrawals::mark_broadcast(
                    &state.db,
                    reserved.id,
                    &broadcast.signature,
                    false,
                    last_valid_block_height,
                    Some("Broadcast sent; confirmation has not been observed yet."),
                )
                .await?;
            }
            BroadcastOutcome::Unknown => {
                withdrawals::mark_broadcast(
                    &state.db,
                    reserved.id,
                    &broadcast.signature,
                    false,
                    last_valid_block_height,
                    Some("Broadcast outcome unknown; reconcile before refunding."),
                )
                .await?;
            }
        }

        let current = db::users::get_by_id(&state.db, user.id)
            .await?
            .unwrap_or(user);
        let status = if broadcast.outcome == BroadcastOutcome::Confirmed {
            WithdrawalStatus::Confirmed
        } else {
            WithdrawalStatus::Sent
        };
        Ok(WithdrawResult {
            signature,
            confirmed: status == WithdrawalStatus::Confirmed,
            status,
            amount,
            fee,
            net,
            balance: reserved.balance + current.cat_balance,
            sol_balance: reserved.balance,
            cat_balance: current.cat_balance,
        })
    }

    /// Admin reconciliation for a withdrawal whose broadcast outcome was
    /// ambiguous or whose confirmation was not observed by the request.
    async fn reconcile_withdrawal(&self, ctx: &Context<'_>, id: ID) -> GqlResult<AdminWithdrawal> {
        let state = app_state(ctx)?;
        require_admin(state, auth_context(ctx)?).await?;
        let id = Uuid::parse_str(&id.0).map_err(|_| AppError::not_found("Withdrawal not found"))?;
        let row = withdrawals::get(&state.db, id)
            .await?
            .ok_or_else(|| AppError::not_found("Withdrawal not found"))?;

        match row.status {
            WithdrawalStatus::Confirmed | WithdrawalStatus::Failed => {
                return Ok((&row).into());
            }
            WithdrawalStatus::Pending | WithdrawalStatus::Sent => {}
        }

        let Some(signature) = row.signature.as_deref() else {
            return gql_err(AppError::unavailable(
                "No broadcast signature was recorded; manual review is required",
            ));
        };

        let status = state
            .solana
            .signature_status(signature)
            .await
            .map_err(|error| {
                tracing::warn!(%error, %id, "withdrawal reconciliation RPC failed");
                AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
            })?;

        let last_valid_block_height = row
            .last_valid_block_height
            .and_then(|height| u64::try_from(height).ok());

        match status {
            Some(status) if status.confirmed => {
                withdrawals::mark_broadcast(
                    &state.db,
                    id,
                    signature,
                    true,
                    row.last_valid_block_height,
                    None,
                )
                .await?;
            }
            Some(status) if status.failed => {
                let message = "The withdrawal failed on-chain. Your balance was refunded.";
                refund_or_log(state, row.user_id, id, row.amount, message).await;
            }
            Some(_) => {}
            None => {
                let expired = match (last_valid_block_height, state.solana.block_height().await) {
                    (Some(last_valid), Ok(height)) => height > last_valid,
                    _ => false,
                };
                if expired {
                    let message = "The withdrawal transaction expired before confirming. Your balance was refunded.";
                    refund_or_log(state, row.user_id, id, row.amount, message).await;
                }
            }
        }

        let updated = withdrawals::get(&state.db, id)
            .await?
            .ok_or_else(|| AppError::not_found("Withdrawal not found"))?;
        Ok((&updated).into())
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

async fn resolve_referral(
    state: &crate::state::AppState,
    code: Option<&str>,
    gift: Option<&str>,
) -> GqlResult<Option<referrals::ResolvedReferral>> {
    let Some(code) = code.map(str::trim).filter(|code| !code.is_empty()) else {
        return Ok(None);
    };
    if code.len() > 64 {
        return gql_err(AppError::bad_request("That invite code is too long"));
    }
    let gift = gift.map(str::trim).filter(|gift| !gift.is_empty());
    if gift.is_some_and(|gift| gift.len() > 64) {
        return gql_err(AppError::bad_request("That gift code is too long"));
    }
    Ok(referrals::resolve(&state.db, code, gift).await?)
}

fn user_payload(state: &crate::state::AppState, user: db::UserRow) -> AuthPayload {
    let is_admin = auth::is_admin(&state.config, &user);
    let token = create_user_session_token(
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

fn wallet_payload(
    state: &crate::state::AppState,
    wallet: &str,
    referrer_id: Option<i64>,
) -> AuthPayload {
    let claims = SessionClaims {
        subject: SessionSubject::Wallet(wallet.to_string()),
        referrer_id,
    };
    let token = create_wallet_session_token(
        wallet,
        referrer_id,
        &state.config.auth_secret,
        state.config.session_ttl_seconds,
        chrono::Utc::now().timestamp(),
    );
    AuthPayload {
        token,
        user: SessionUser::unregistered(Some(wallet.to_string()), &auth::display_seed(&claims)),
        is_admin: false,
    }
}

fn guest_payload(
    state: &crate::state::AppState,
    guest_id: &str,
    referrer_id: Option<i64>,
) -> AuthPayload {
    let claims = SessionClaims {
        subject: SessionSubject::Guest(guest_id.to_string()),
        referrer_id,
    };
    let token = create_guest_session_token(
        guest_id,
        referrer_id,
        &state.config.auth_secret,
        state.config.session_ttl_seconds,
        chrono::Utc::now().timestamp(),
    );
    AuthPayload {
        token,
        user: SessionUser::unregistered(None, &auth::display_seed(&claims)),
        is_admin: false,
    }
}

fn withdraw_result_from_row(
    row: &WithdrawalRow,
    sol_balance: Amount,
    cat_balance: Amount,
) -> WithdrawResult {
    WithdrawResult {
        signature: row.signature.clone(),
        confirmed: row.status == WithdrawalStatus::Confirmed,
        status: row.status,
        amount: row.amount,
        fee: row.fee,
        net: row.net,
        balance: sol_balance + cat_balance,
        sol_balance,
        cat_balance,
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
