use std::collections::HashMap;

use serde_json::Value;
use solana_sdk::pubkey::Pubkey;

use crate::{
    amount::Amount,
    config::Config,
    error::{AppError, AppResult},
    solana::{
        rpc::SolanaClient,
        token::{TOKEN_2022_PROGRAM, resolve_treasury_address},
    },
};

#[derive(Debug, Clone, Copy)]
pub struct VerifiedDeposit {
    pub amount: Amount,
    pub block_time: Option<i64>,
}

#[derive(Debug, Clone)]
struct TokenTransfer {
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
    let treasury = resolve_treasury_address(config)
        .ok_or_else(|| AppError::unavailable("Treasury wallet is not configured"))?;
    let mint = config
        .rinu_mint
        .as_deref()
        .ok_or_else(|| AppError::unavailable("The RINU mint is not configured"))?;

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

    let transfers = extract_transfers(&transaction, mint);
    if transfers.is_empty() {
        return Err(AppError::bad_request(
            "No RINU token transfer to the ROLL INU treasury was found in that transaction",
        ));
    }

    let instruction_total =
        verified_transfer_total(client, &transfers, sender, &treasury, mint).await?;
    if instruction_total <= Amount::ZERO {
        return Err(AppError::bad_request(
            "That transaction does not transfer RINU from your wallet to the treasury",
        ));
    }

    // Prefer the observed treasury balance increase when the RPC exposes it, so
    // Token-2022 transfer fees reduce the credited amount correctly.
    let delta = treasury_token_delta(&transaction, &treasury.to_string(), mint);
    let amount = if delta > Amount::ZERO {
        Amount(instruction_total.0.min(delta.0))
    } else {
        instruction_total
    };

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

async fn verified_transfer_total(
    client: &SolanaClient,
    transfers: &[TokenTransfer],
    sender: &str,
    treasury: &Pubkey,
    mint: &str,
) -> AppResult<Amount> {
    let accounts: Vec<String> = transfers
        .iter()
        .flat_map(|transfer| [transfer.source.clone(), transfer.destination.clone()])
        .collect::<std::collections::HashSet<_>>()
        .into_iter()
        .collect();

    let mut info_by_address = HashMap::new();
    for account in accounts {
        match client.get_account_info(&account).await {
            Ok(info) => {
                if let Some(info) = info {
                    info_by_address.insert(account, info);
                }
            }
            Err(error) => {
                tracing::error!(%error, "token account lookup failed");
                return Err(AppError::unavailable(
                    "Could not reach Solana RPC. Try again in a moment.",
                ));
            }
        }
    }

    let treasury_address = treasury.to_string();
    let mut total = Amount::ZERO;
    for transfer in transfers {
        let (Some(source), Some(destination)) = (
            info_by_address.get(&transfer.source),
            info_by_address.get(&transfer.destination),
        ) else {
            continue;
        };
        if source.owner != sender
            || destination.owner != treasury_address
            || destination.mint != mint
            || source.mint != mint
        {
            continue;
        }
        total = total + transfer.amount;
    }
    Ok(total)
}

fn extract_transfers(transaction: &Value, mint: &str) -> Vec<TokenTransfer> {
    let instructions = transaction
        .pointer("/transaction/message/instructions")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    instructions
        .iter()
        .filter(|instruction| is_token_2022(instruction))
        .filter_map(|instruction| {
            let parsed = instruction.get("parsed")?;
            let kind = parsed.get("type")?.as_str()?;
            if kind != "transfer" && kind != "transferChecked" {
                return None;
            }
            let info = parsed.get("info")?;
            let source = info.get("source")?.as_str()?.to_string();
            let destination = info.get("destination")?.as_str()?.to_string();
            if let Some(instruction_mint) = info.get("mint").and_then(Value::as_str)
                && instruction_mint != mint
            {
                return None;
            }
            let amount = info
                .pointer("/tokenAmount/amount")
                .or_else(|| info.get("amount"))
                .and_then(crate::solana::rpc::parse_amount)?;
            if amount <= Amount::ZERO {
                return None;
            }
            Some(TokenTransfer {
                source,
                destination,
                amount,
            })
        })
        .collect()
}

fn is_token_2022(instruction: &Value) -> bool {
    instruction.get("program").and_then(Value::as_str) == Some("spl-token-2022")
        || instruction.get("programId").and_then(Value::as_str) == Some(TOKEN_2022_PROGRAM)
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

fn treasury_token_delta(transaction: &Value, treasury: &str, mint: &str) -> Amount {
    let before = token_balances(transaction, "/meta/preTokenBalances", treasury, mint);
    let mut delta = Amount::ZERO;

    if let Some(after) = transaction
        .pointer("/meta/postTokenBalances")
        .and_then(Value::as_array)
    {
        for balance in after {
            if balance.get("mint").and_then(Value::as_str) != Some(mint)
                || balance.get("owner").and_then(Value::as_str) != Some(treasury)
            {
                continue;
            }
            let Some(index) = balance.get("accountIndex").and_then(Value::as_i64) else {
                continue;
            };
            let Some(after) = balance
                .pointer("/uiTokenAmount/amount")
                .and_then(crate::solana::rpc::parse_amount)
            else {
                continue;
            };
            let before = before.get(&index).copied().unwrap_or(Amount::ZERO);
            if after > before {
                delta = delta + (after - before);
            }
        }
    }

    delta
}

fn token_balances(
    transaction: &Value,
    pointer: &str,
    treasury: &str,
    mint: &str,
) -> HashMap<i64, Amount> {
    let mut balances = HashMap::new();
    let Some(entries) = transaction.pointer(pointer).and_then(Value::as_array) else {
        return balances;
    };
    for balance in entries {
        if balance.get("mint").and_then(Value::as_str) != Some(mint)
            || balance.get("owner").and_then(Value::as_str) != Some(treasury)
        {
            continue;
        }
        let (Some(index), Some(amount)) = (
            balance.get("accountIndex").and_then(Value::as_i64),
            balance
                .pointer("/uiTokenAmount/amount")
                .and_then(crate::solana::rpc::parse_amount),
        ) else {
            continue;
        };
        balances.insert(index, amount);
    }
    balances
}

fn is_signature(value: &str) -> bool {
    bs58::decode(value)
        .into_vec()
        .map(|bytes| bytes.len() == 64)
        .unwrap_or(false)
}
