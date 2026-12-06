use serde_json::Value;

use crate::{
    amount::Amount,
    config::Config,
    error::{AppError, AppResult},
    solana::{rpc::SolanaClient, wallet::resolve_treasury_address},
};

const SYSTEM_PROGRAM: &str = "11111111111111111111111111111111";

#[derive(Debug, Clone, Copy)]
pub struct VerifiedDeposit {
    pub amount: Amount,
    pub block_time: Option<i64>,
}

#[derive(Debug, Clone)]
struct SolTransfer {
    source: String,
    destination: String,
    amount: Amount,
}

pub async fn verify_deposit(
    config: &Config,
    client: &SolanaClient,
    signature: &str,
    sender: &str,
) -> AppResult<VerifiedDeposit> {
    if !crate::treasury::deposits_enabled(config) {
        return Err(AppError::unavailable(
            "Deposits are disabled until the treasury signing key is configured and matches the deposit address",
        ));
    }

    let treasury = resolve_treasury_address(config)
        .ok_or_else(|| AppError::unavailable("Treasury wallet is not configured"))?;

    if !is_signature(signature) {
        return Err(AppError::bad_request(
            "That is not a valid Solana transaction signature",
        ));
    }

    let transaction = client.get_transaction(signature).await.map_err(|error| {
        tracing::error!(%error, "deposit lookup failed");
        AppError::unavailable("Could not reach Solana RPC. Try again in a moment.")
    })?;

    let Some(transaction) = transaction else {
        return Err(AppError::not_found(
            "Transaction not found yet. Wait a moment and try again.",
        ));
    };

    if is_failed_transaction(&transaction) {
        return Err(AppError::bad_request("That transaction failed on-chain"));
    }

    if !was_signed_by(&transaction, sender) {
        return Err(AppError::bad_request(
            "This transaction was not signed by your connected wallet",
        ));
    }

    let treasury_address = treasury.to_string();
    let amount = extract_transfers(&transaction)
        .into_iter()
        .filter(|transfer| transfer.source == sender && transfer.destination == treasury_address)
        .fold(Amount::ZERO, |total, transfer| total + transfer.amount);
    if amount <= Amount::ZERO {
        return Err(AppError::bad_request(
            "That transaction does not transfer SOL from your wallet to the treasury",
        ));
    }

    let block_time = transaction.get("blockTime").and_then(Value::as_i64);
    if let Some(block_time) = block_time
        && chrono::Utc::now().timestamp() - block_time > config.max_deposit_age_seconds
    {
        return Err(AppError::bad_request(
            "That deposit is older than the allowed window",
        ));
    }

    Ok(VerifiedDeposit { amount, block_time })
}

fn extract_transfers(transaction: &Value) -> Vec<SolTransfer> {
    let instructions = transaction
        .pointer("/transaction/message/instructions")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    instructions
        .iter()
        .filter(|instruction| is_system_program(instruction))
        .filter_map(|instruction| {
            let parsed = instruction.get("parsed")?;
            if parsed.get("type")?.as_str()? != "transfer" {
                return None;
            }
            let info = parsed.get("info")?;
            let source = info.get("source")?.as_str()?.to_string();
            let destination = info.get("destination")?.as_str()?.to_string();
            let amount = info
                .get("lamports")
                .and_then(crate::solana::rpc::parse_amount)?;
            if amount <= Amount::ZERO {
                return None;
            }
            Some(SolTransfer {
                source,
                destination,
                amount,
            })
        })
        .collect()
}

fn is_system_program(instruction: &Value) -> bool {
    instruction.get("program").and_then(Value::as_str) == Some("system")
        || instruction.get("programId").and_then(Value::as_str) == Some(SYSTEM_PROGRAM)
}

fn was_signed_by(transaction: &Value, sender: &str) -> bool {
    transaction
        .pointer("/transaction/message/accountKeys")
        .and_then(Value::as_array)
        .is_some_and(|keys| {
            keys.iter().any(|key| {
                key.get("signer") == Some(&Value::Bool(true))
                    && key.get("pubkey").and_then(Value::as_str) == Some(sender)
            })
        })
}

fn is_failed_transaction(transaction: &Value) -> bool {
    transaction
        .pointer("/meta/err")
        .is_some_and(|error| !error.is_null())
}

fn is_signature(value: &str) -> bool {
    bs58::decode(value)
        .into_vec()
        .map(|bytes| bytes.len() == 64)
        .unwrap_or(false)
}
