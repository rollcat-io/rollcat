use std::{collections::HashMap, str::FromStr, sync::Arc, time::Duration};

use anyhow::{Context, Result};
use reqwest::Client;
use serde_json::{Value, json};
use solana_sdk::pubkey::Pubkey;
use tokio::sync::RwLock;

use crate::amount::Amount;

const BALANCE_TTL_MS: u64 = 15_000;

#[derive(Debug, Clone)]
pub struct LatestBlockhash {
    pub blockhash: String,
    pub last_valid_block_height: u64,
}

#[derive(Debug, Clone, Copy)]
pub struct SignatureStatus {
    pub failed: bool,
    pub confirmed: bool,
}

pub struct SolanaClient {
    http: Client,
    rpc_url: String,
    balances: RwLock<HashMap<String, (Option<Amount>, u64)>>,
}

impl SolanaClient {
    pub fn new(rpc_url: impl Into<String>, timeout: Duration) -> Result<Arc<Self>> {
        let http = Client::builder()
            .timeout(timeout)
            .user_agent("rollcat-server/0.1")
            .build()
            .context("failed to build the Solana RPC client")?;
        Ok(Arc::new(Self {
            http,
            rpc_url: rpc_url.into(),
            balances: RwLock::new(HashMap::new()),
        }))
    }

    pub fn rpc_url(&self) -> &str {
        &self.rpc_url
    }

    pub async fn get_transaction(&self, signature: &str) -> Result<Option<Value>> {
        let result = self
            .call(
                "getTransaction",
                json!([
                    signature,
                    {
                        "commitment": "confirmed",
                        "encoding": "jsonParsed",
                        "maxSupportedTransactionVersion": 1
                    }
                ]),
            )
            .await?;
        Ok((!result.is_null()).then_some(result))
    }

    /// Lamport balance of an account.
    pub async fn get_balance(&self, owner: &str) -> Result<Amount> {
        let owner = Pubkey::from_str(owner).context("invalid wallet address")?;
        let result = self
            .call(
                "getBalance",
                json!([owner.to_string(), {"commitment": "confirmed"}]),
            )
            .await?;
        result
            .get("value")
            .and_then(parse_amount)
            .context("missing balance")
    }

    /// Lamport balance of an account, cached briefly. `None` means the RPC could
    /// not answer, which the treasury check treats as unavailable.
    pub async fn sol_balance(&self, owner: &str) -> Option<Amount> {
        let key = owner.to_string();
        {
            let balances = self.balances.read().await;
            if let Some((value, expires_at)) = balances.get(&key)
                && *expires_at > now_ms()
            {
                return *value;
            }
        }

        let value = match self.get_balance(owner).await {
            Ok(balance) => Some(balance),
            Err(error) => {
                tracing::warn!(%error, owner, "solana balance lookup failed");
                None
            }
        };

        self.balances
            .write()
            .await
            .insert(key, (value, now_ms() + BALANCE_TTL_MS));
        value
    }

    pub async fn invalidate_balances(&self, owner: Option<&str>) {
        let mut balances = self.balances.write().await;
        match owner {
            Some(owner) => balances.retain(|key, _| key != owner),
            None => balances.clear(),
        }
    }

    pub async fn latest_blockhash(&self) -> Result<LatestBlockhash> {
        let result = self
            .call("getLatestBlockhash", json!([{"commitment": "confirmed"}]))
            .await?;
        let value = result
            .get("value")
            .context("missing getLatestBlockhash value")?;
        let blockhash = value
            .get("blockhash")
            .and_then(Value::as_str)
            .context("missing blockhash")?
            .to_string();
        let last_valid_block_height = value
            .get("lastValidBlockHeight")
            .and_then(Value::as_u64)
            .context("missing lastValidBlockHeight")?;
        Ok(LatestBlockhash {
            blockhash,
            last_valid_block_height,
        })
    }

    pub async fn send_transaction(&self, encoded_transaction: &str) -> Result<String> {
        let result = self
            .call(
                "sendTransaction",
                json!([
                    encoded_transaction,
                    {"encoding": "base64", "skipPreflight": false, "maxRetries": 3}
                ]),
            )
            .await?;
        result
            .as_str()
            .map(str::to_string)
            .context("missing transaction signature")
    }

    pub async fn signature_status(&self, signature: &str) -> Result<Option<SignatureStatus>> {
        let result = self
            .call(
                "getSignatureStatuses",
                json!([[signature], {"searchTransactionHistory": true}]),
            )
            .await?;
        let Some(entry) = result.get("value").and_then(|value| value.get(0)) else {
            return Ok(None);
        };
        if entry.is_null() {
            return Ok(None);
        }
        let failed = entry.get("err").is_some_and(|error| !error.is_null());
        let confirmation = entry
            .get("confirmationStatus")
            .and_then(Value::as_str)
            .unwrap_or_default();
        Ok(Some(SignatureStatus {
            failed,
            confirmed: confirmation == "confirmed" || confirmation == "finalized",
        }))
    }

    pub async fn block_height(&self) -> Result<u64> {
        let result = self
            .call("getBlockHeight", json!([{"commitment": "confirmed"}]))
            .await?;
        result.as_u64().context("missing block height")
    }

    async fn call(&self, method: &str, params: Value) -> Result<Value> {
        let payload = json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": method,
            "params": params,
        });

        let response = self
            .http
            .post(&self.rpc_url)
            .json(&payload)
            .send()
            .await
            .map_err(|error| {
                // `without_url` prevents RPC credentials embedded in the URL
                // from being carried into logs via the error source.
                anyhow::anyhow!(
                    "Solana RPC {method} request failed: {}",
                    error.without_url()
                )
            })?;

        if !response.status().is_success() {
            anyhow::bail!("Solana RPC {method} returned {}", response.status());
        }

        let body: Value = response
            .json()
            .await
            .with_context(|| format!("Solana RPC {method} returned invalid JSON"))?;

        if let Some(error) = body.get("error").filter(|error| !error.is_null()) {
            anyhow::bail!("Solana RPC {method} error: {error}");
        }

        Ok(body.get("result").cloned().unwrap_or(Value::Null))
    }
}

pub fn parse_amount(value: &Value) -> Option<Amount> {
    if let Some(text) = value.as_str() {
        return text.parse::<i128>().ok().map(Amount);
    }
    if let Some(number) = value.as_i64() {
        return Some(Amount(i128::from(number)));
    }
    value.as_u64().map(|number| Amount(i128::from(number)))
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}
