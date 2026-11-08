use std::{str::FromStr, time::Duration};

use base64::{Engine, engine::general_purpose::STANDARD};
use solana_sdk::{pubkey::Pubkey, signature::Keypair, signer::Signer, transaction::Transaction};

use crate::{
    amount::Amount,
    config::Config,
    error::{AppError, AppResult},
    solana::{
        rpc::SolanaClient,
        token::{
            associated_token_address, create_associated_token_idempotent_instruction,
            parse_keypair, resolve_treasury_address, transfer_checked_instruction,
        },
    },
};

const CONFIRMATION_TIMEOUT: Duration = Duration::from_secs(30);
const CONFIRMATION_POLL: Duration = Duration::from_secs(1);

#[derive(Debug, Clone)]
pub struct Broadcast {
    pub signature: String,
    pub confirmed: bool,
    pub failed: bool,
}

/// Sends RINU (Token-2022) from the treasury to `destination`'s associated token
/// account, creating that account if needed. The treasury pays the fee.
pub async fn send_tokens_from_treasury(
    config: &Config,
    client: &SolanaClient,
    destination: &str,
    amount: Amount,
) -> AppResult<Broadcast> {
    let treasury_keypair = treasury_keypair(config)?;
    let treasury_address = treasury_keypair.pubkey();
    let destination = Pubkey::from_str(destination)
        .map_err(|_| AppError::bad_request("Invalid destination wallet"))?;
    let mint_text = config
        .rinu_mint
        .as_deref()
        .ok_or_else(|| AppError::unavailable("The RINU mint is not configured"))?;
    let mint = Pubkey::from_str(mint_text)
        .map_err(|_| AppError::unavailable("The RINU mint is not configured"))?;

    if amount <= Amount::ZERO {
        return Err(AppError::bad_request("Invalid withdrawal amount"));
    }
    let amount_units = u64::try_from(amount.get())
        .map_err(|_| AppError::bad_request("Invalid withdrawal amount"))?;

    let accounts = client
        .get_token_accounts_by_owner(&treasury_address.to_string(), mint_text)
        .await
        .map_err(|error| {
            tracing::error!(%error, "treasury token accounts lookup failed");
            AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
        })?;

    let source = accounts
        .iter()
        .filter(|account| account.amount >= amount)
        .max_by_key(|account| account.amount.get())
        .ok_or_else(|| {
            AppError::unavailable("The treasury does not hold enough RINU for that withdrawal")
        })?;

    let destination_token_account = associated_token_address(&destination, &mint);
    let latest_blockhash = client.latest_blockhash().await.map_err(|error| {
        tracing::error!(%error, "latest blockhash lookup failed");
        AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
    })?;
    let last_valid_block_height = latest_blockhash.last_valid_block_height;
    let blockhash = latest_blockhash.blockhash.parse().map_err(|_| {
        tracing::error!("Solana RPC returned an invalid blockhash");
        AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
    })?;

    let instructions = vec![
        create_associated_token_idempotent_instruction(
            &treasury_address,
            &destination,
            &mint,
            &destination_token_account,
        ),
        transfer_checked_instruction(
            &source.address,
            &mint,
            &destination_token_account,
            &treasury_address,
            amount_units,
            source.decimals,
        ),
    ];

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
    let encoded = STANDARD.encode(wire);

    let broadcast_signature = client.send_transaction(&encoded).await.map_err(|error| {
        tracing::error!(%error, "withdrawal broadcast failed");
        AppError::unavailable("The withdrawal could not be broadcast")
    })?;

    client
        .invalidate_balances(Some(&treasury_address.to_string()))
        .await;

    let confirmed =
        wait_for_confirmation(client, &broadcast_signature, last_valid_block_height).await;

    if confirmed.is_none() {
        tracing::warn!(
            signature = %broadcast_signature,
            "withdrawal broadcast but not confirmed before timeout"
        );
    }

    Ok(Broadcast {
        signature: if broadcast_signature.is_empty() {
            signature
        } else {
            broadcast_signature
        },
        confirmed: confirmed == Some(true),
        failed: confirmed == Some(false),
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

/// `Some(true)` confirmed, `Some(false)` failed on-chain, `None` timed out.
async fn wait_for_confirmation(
    client: &SolanaClient,
    signature: &str,
    last_valid_block_height: u64,
) -> Option<bool> {
    let deadline = tokio::time::Instant::now() + CONFIRMATION_TIMEOUT;
    while tokio::time::Instant::now() < deadline {
        match client.signature_status(signature).await {
            Ok(Some(status)) if status.failed => return Some(false),
            Ok(Some(status)) if status.confirmed => return Some(true),
            Ok(_) => {}
            Err(error) => tracing::warn!(%error, signature, "confirmation poll failed"),
        }

        if last_valid_block_height > 0
            && let Ok(height) = client.block_height().await
            && height > last_valid_block_height
        {
            return None;
        }

        tokio::time::sleep(CONFIRMATION_POLL).await;
    }
    None
}
