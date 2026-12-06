use std::{str::FromStr, time::Duration};

use base64::{Engine, engine::general_purpose::STANDARD};
use solana_sdk::{pubkey::Pubkey, signature::Keypair, signer::Signer, transaction::Transaction};

use crate::{
    amount::Amount,
    config::Config,
    error::{AppError, AppResult},
    solana::{
        rpc::SolanaClient,
        wallet::{parse_keypair, resolve_treasury_address, system_transfer_instruction},
    },
};

const CONFIRMATION_TIMEOUT: Duration = Duration::from_secs(30);
const CONFIRMATION_POLL: Duration = Duration::from_secs(1);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BroadcastOutcome {
    Confirmed,
    Failed,
    Expired,
    TimedOut,
    /// The RPC call errored after the transaction was signed. It may or may not
    /// have reached the network, so it must be reconciled rather than refunded.
    Unknown,
}

#[derive(Debug, Clone)]
pub struct Broadcast {
    pub signature: String,
    pub outcome: BroadcastOutcome,
    pub last_valid_block_height: Option<u64>,
}

/// Sends `amount` SOL from the treasury to `destination`. `amount` is the net
/// amount after the withdrawal fee has been withheld; the treasury still signs
/// and pays the network fee, which the withheld fee covers.
///
/// Errors returned before a transaction is signed are safe to refund. Once the
/// transaction is serialized, ambiguous RPC failures are returned as
/// [`BroadcastOutcome::Unknown`] and must not be refunded automatically.
pub async fn send_sol_from_treasury(
    config: &Config,
    client: &SolanaClient,
    destination: &str,
    amount: Amount,
) -> AppResult<Broadcast> {
    let treasury_keypair = treasury_keypair(config)?;
    let treasury_address = treasury_keypair.pubkey();
    let destination = Pubkey::from_str(destination)
        .map_err(|_| AppError::bad_request("Invalid destination wallet"))?;

    if amount <= Amount::ZERO {
        return Err(AppError::bad_request("Invalid withdrawal amount"));
    }
    let amount_units = u64::try_from(amount.get())
        .map_err(|_| AppError::bad_request("Invalid withdrawal amount"))?;

    if let Some(balance) = client.sol_balance(&treasury_address.to_string()).await
        && balance < amount
    {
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

    let instruction = system_transfer_instruction(&treasury_address, &destination, amount_units);
    let transaction = Transaction::new_signed_with_payer(
        &[instruction],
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
    let encoded = STANDARD.encode(wire);

    let broadcast_signature = match client.send_transaction(&encoded).await {
        Ok(signature) => signature,
        Err(error) => {
            tracing::warn!(%error, signature = %signature, "withdrawal broadcast outcome unknown");
            client
                .invalidate_balances(Some(&treasury_address.to_string()))
                .await;
            return Ok(Broadcast {
                signature,
                outcome: BroadcastOutcome::Unknown,
                last_valid_block_height: Some(last_valid_block_height),
            });
        }
    };

    client
        .invalidate_balances(Some(&treasury_address.to_string()))
        .await;

    let outcome =
        wait_for_confirmation(client, &broadcast_signature, last_valid_block_height).await;

    Ok(Broadcast {
        signature: if broadcast_signature.is_empty() {
            signature
        } else {
            broadcast_signature
        },
        outcome,
        last_valid_block_height: Some(last_valid_block_height),
    })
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
    signature: &str,
    last_valid_block_height: u64,
) -> BroadcastOutcome {
    let deadline = tokio::time::Instant::now() + CONFIRMATION_TIMEOUT;
    while tokio::time::Instant::now() < deadline {
        match client.signature_status(signature).await {
            Ok(Some(status)) if status.failed => return BroadcastOutcome::Failed,
            Ok(Some(status)) if status.confirmed => return BroadcastOutcome::Confirmed,
            Ok(_) => {}
            Err(error) => tracing::warn!(%error, signature, "confirmation poll failed"),
        }

        if last_valid_block_height > 0
            && let Ok(height) = client.block_height().await
            && height > last_valid_block_height
        {
            return BroadcastOutcome::Expired;
        }

        tokio::time::sleep(CONFIRMATION_POLL).await;
    }
    BroadcastOutcome::TimedOut
}
