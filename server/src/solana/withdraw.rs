use std::{str::FromStr, time::Duration};

use base64::{Engine, engine::general_purpose::STANDARD};
use solana_sdk::{pubkey::Pubkey, signature::Keypair, signer::Signer, transaction::Transaction};

use crate::{
    amount::Amount,
    config::Config,
    error::{AppError, AppResult},
    solana::{
        rpc::{SendResult, SolanaClient},
        wallet::{
            parse_keypair, resolve_treasury_address, set_compute_unit_price_instruction,
            system_transfer_instruction,
        },
    },
};

/// How long the live request waits for confirmation before returning `sent`.
/// The background reconciler keeps rebroadcasting afterwards, so the player is
/// not left staring at a frozen menu.
pub const INLINE_CONFIRMATION_TIMEOUT: Duration = Duration::from_secs(6);
const CONFIRMATION_POLL: Duration = Duration::from_secs(1);
const REBROADCAST_INTERVAL: Duration = Duration::from_secs(2);
/// Lamports reserved above the withdrawal amount for the base fee and priority
/// fee when checking that the treasury can afford the transfer.
const FEE_PAYER_BUFFER: i128 = 50_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BroadcastOutcome {
    Confirmed,
    Failed,
    Expired,
    TimedOut,
    /// The node definitively rejected the transaction before forwarding it, so
    /// it is safe to refund.
    Rejected,
    /// The RPC call errored after the transaction was signed. It may or may not
    /// have reached the network, so it must be reconciled rather than refunded.
    Unknown,
}

/// A signed transfer that has not been broadcast yet. It is persisted before
/// the first send so the exact same wire transaction can be rebroadcast.
#[derive(Debug, Clone)]
pub struct PreparedTransfer {
    pub signature: String,
    pub wire: String,
    pub last_valid_block_height: u64,
}

#[derive(Debug, Clone)]
pub struct Broadcast {
    pub outcome: BroadcastOutcome,
    /// Technical detail for the admin console and logs. Never shown verbatim to
    /// the player.
    pub note: Option<String>,
}

/// Builds and signs a native SOL transfer of `amount` from the treasury to
/// `destination`. `amount` is the net amount after the withdrawal fee; the
/// treasury still signs and pays the network fee, which the withheld fee covers.
///
/// Errors returned here happen before anything is persisted or broadcast, so
/// the caller can fail the request without refunding.
pub async fn prepare_transfer(
    config: &Config,
    client: &SolanaClient,
    destination: &str,
    amount: Amount,
) -> AppResult<PreparedTransfer> {
    let treasury_keypair = treasury_keypair(config)?;
    let treasury_address = treasury_keypair.pubkey();
    let destination = Pubkey::from_str(destination)
        .map_err(|_| AppError::bad_request("Invalid destination wallet"))?;

    if amount <= Amount::ZERO {
        return Err(AppError::bad_request("Invalid withdrawal amount"));
    }
    let amount_units = u64::try_from(amount.get())
        .map_err(|_| AppError::bad_request("Invalid withdrawal amount"))?;

    // Use a fresh balance rather than the cached one: a stale value would let a
    // transfer through that the node then rejects during preflight.
    let balance = client
        .get_balance(&treasury_address.to_string())
        .await
        .map_err(|error| {
            tracing::warn!(%error, "treasury balance lookup failed");
            AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
        })?;
    if balance < amount + Amount(FEE_PAYER_BUFFER) {
        return Err(AppError::unavailable(
            "The treasury does not hold enough SOL for that withdrawal",
        ));
    }

    let latest_blockhash = client.latest_blockhash().await.map_err(|error| {
        tracing::error!(%error, "latest blockhash lookup failed");
        AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
    })?;
    let last_valid_block_height = latest_blockhash.last_valid_block_height;
    let blockhash = latest_blockhash.blockhash.parse().map_err(|_| {
        tracing::error!("Solana RPC returned an invalid blockhash");
        AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
    })?;

    let mut instructions = Vec::with_capacity(2);
    if config.priority_fee_micro_lamports > 0 {
        instructions.push(set_compute_unit_price_instruction(
            config.priority_fee_micro_lamports,
        ));
    }
    instructions.push(system_transfer_instruction(
        &treasury_address,
        &destination,
        amount_units,
    ));

    let transaction = Transaction::new_signed_with_payer(
        &instructions,
        Some(&treasury_address),
        &[&treasury_keypair],
        blockhash,
    );
    let signature = transaction
        .signatures
        .first()
        .map(ToString::to_string)
        .ok_or_else(|| AppError::unavailable("The withdrawal could not be signed"))?;

    let wire = bincode::serialize(&transaction).map_err(|error| {
        tracing::error!(%error, "transaction serialization failed");
        AppError::unavailable("The withdrawal could not be broadcast")
    })?;

    Ok(PreparedTransfer {
        signature,
        wire: STANDARD.encode(wire),
        last_valid_block_height,
    })
}

/// Broadcasts a prepared transfer, waits briefly for confirmation, and
/// re-sends the same signed transaction while it is still valid.
pub async fn send_transfer(client: &SolanaClient, prepared: &PreparedTransfer) -> Broadcast {
    let mut ambiguous = None;

    match client.send_transaction(&prepared.wire).await {
        Ok(SendResult::Accepted(_)) => {}
        Ok(SendResult::Rejected(reason)) => {
            // A rejection normally means the node never forwarded the transfer.
            // Double-check the signature first: an "already processed" rejection
            // means it did land and must be confirmed, not refunded.
            match client.signature_status(&prepared.signature).await {
                Ok(Some(status)) if status.confirmed => {
                    return Broadcast {
                        outcome: BroadcastOutcome::Confirmed,
                        note: None,
                    };
                }
                Ok(Some(status)) if status.failed => {
                    return Broadcast {
                        outcome: BroadcastOutcome::Failed,
                        note: Some(reason),
                    };
                }
                _ => {}
            }

            tracing::warn!(%reason, signature = %prepared.signature, "withdrawal rejected by the RPC");
            return Broadcast {
                outcome: BroadcastOutcome::Rejected,
                note: Some(reason),
            };
        }
        Ok(SendResult::Ambiguous(reason)) => {
            tracing::warn!(%reason, signature = %prepared.signature, "withdrawal broadcast outcome ambiguous");
            ambiguous = Some(reason);
        }
        Err(error) => {
            tracing::warn!(%error, signature = %prepared.signature, "withdrawal broadcast request failed");
            ambiguous = Some(error.to_string());
        }
    }

    // Bound the whole wait, including slow RPC calls, so the GraphQL request
    // can never stall for the old 30s confirmation window.
    let outcome = tokio::time::timeout(
        INLINE_CONFIRMATION_TIMEOUT + Duration::from_secs(2),
        wait_for_confirmation(client, prepared, INLINE_CONFIRMATION_TIMEOUT),
    )
    .await
    .unwrap_or(BroadcastOutcome::TimedOut);
    let outcome = match (outcome, ambiguous.is_some()) {
        (BroadcastOutcome::TimedOut, true) => BroadcastOutcome::Unknown,
        (outcome, _) => outcome,
    };

    Broadcast {
        outcome,
        note: ambiguous,
    }
}

fn treasury_keypair(config: &Config) -> AppResult<Keypair> {
    let keypair = config
        .treasury_private_key
        .as_deref()
        .and_then(parse_keypair)
        .ok_or_else(|| AppError::unavailable("Treasury signing key is not configured"))?;
    if let Some(configured) = resolve_treasury_address(config)
        && configured != keypair.pubkey()
    {
        return Err(AppError::unavailable(
            "Treasury signing key does not match the deposit address",
        ));
    }
    Ok(keypair)
}

async fn wait_for_confirmation(
    client: &SolanaClient,
    prepared: &PreparedTransfer,
    timeout: Duration,
) -> BroadcastOutcome {
    let deadline = tokio::time::Instant::now() + timeout;
    let mut last_rebroadcast = tokio::time::Instant::now();

    loop {
        match client.signature_status(&prepared.signature).await {
            Ok(Some(status)) if status.failed => return BroadcastOutcome::Failed,
            Ok(Some(status)) if status.confirmed => return BroadcastOutcome::Confirmed,
            Ok(_) => {}
            Err(error) => tracing::warn!(
                %error,
                signature = %prepared.signature,
                "confirmation poll failed"
            ),
        }

        if prepared.last_valid_block_height > 0
            && let Ok(height) = client.block_height().await
            && height > prepared.last_valid_block_height
        {
            return BroadcastOutcome::Expired;
        }

        let now = tokio::time::Instant::now();
        if now >= deadline {
            return BroadcastOutcome::TimedOut;
        }

        // A single forward can be dropped on mainnet. Re-sending the identical
        // signed transaction is idempotent and materially improves landing.
        if last_rebroadcast.elapsed() >= REBROADCAST_INTERVAL {
            if let Err(error) = client.send_transaction(&prepared.wire).await {
                tracing::warn!(
                    %error,
                    signature = %prepared.signature,
                    "withdrawal rebroadcast failed"
                );
            }
            last_rebroadcast = now;
        }

        tokio::time::sleep(CONFIRMATION_POLL).await;
    }
}
