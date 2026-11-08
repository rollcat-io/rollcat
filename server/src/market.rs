use std::{collections::HashMap, sync::Arc, time::Duration};

use anyhow::{Context, Result};
use reqwest::Client;
use tokio::sync::RwLock;

const ENDPOINTS: [&str; 2] = [
    "https://data-api.binance.vision/api/v3/klines",
    "https://api.binance.com/api/v3/klines",
];
const SYMBOL: &str = "SOLUSDT";
const MARKET_TTL_MS: u64 = 900;
const FRESH_PRICE_TTL_MS: u64 = 5_000;
const STALE_PRICE_TTL_MS: u64 = 10 * 60_000;

#[derive(Debug, Clone, Copy, serde::Serialize)]
pub struct Candle {
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

#[derive(Debug, Clone)]
pub struct MarketSnapshot {
    pub candles: Vec<Candle>,
    pub source: &'static str,
}

struct MarketCache {
    candles: Vec<Candle>,
    expires_at_ms: u64,
}

struct PriceCache {
    price: f64,
    expires_at_ms: u64,
}

pub struct PriceFeed {
    http: Client,
    market: RwLock<Option<MarketCache>>,
    prices: RwLock<HashMap<i64, PriceCache>>,
}

impl PriceFeed {
    pub fn new(timeout: Duration) -> Result<Arc<Self>> {
        let http = Client::builder()
            .timeout(timeout)
            .user_agent("roll-inu-server/0.1")
            .build()
            .context("failed to build the price feed HTTP client")?;
        Ok(Arc::new(Self {
            http,
            market: RwLock::new(None),
            prices: RwLock::new(HashMap::new()),
        }))
    }

    pub async fn market(&self, limit: i64) -> Result<MarketSnapshot> {
        let limit = limit.clamp(20, 500);
        {
            let cache = self.market.read().await;
            if let Some(cached) = cache.as_ref()
                && cached.expires_at_ms > now_ms()
                && cached.candles.len() as i64 >= limit
            {
                return Ok(MarketSnapshot {
                    candles: cached.candles[cached.candles.len() - limit as usize..].to_vec(),
                    source: "binance",
                });
            }
        }

        let candles = self
            .fetch_klines(&[("limit", limit.to_string())])
            .await
            .context("binance klines request failed")?;

        *self.market.write().await = Some(MarketCache {
            candles: candles.clone(),
            expires_at_ms: now_ms() + MARKET_TTL_MS,
        });

        Ok(MarketSnapshot {
            candles,
            source: "binance",
        })
    }

    /// Close of the last completed one-second candle strictly before `timestamp`.
    pub async fn price_at(&self, timestamp: i64) -> Result<Option<f64>> {
        {
            let prices = self.prices.read().await;
            if let Some(cached) = prices.get(&timestamp)
                && cached.expires_at_ms > now_ms()
            {
                return Ok(Some(cached.price));
            }
        }

        let candles = self
            .fetch_klines(&[
                ("startTime", ((timestamp - 60) * 1000).to_string()),
                ("endTime", ((timestamp - 1) * 1000).to_string()),
                ("limit", "200".to_string()),
            ])
            .await
            .context("binance price lookup failed")?;

        let Some(candle) = candles
            .iter()
            .rev()
            .find(|candle| candle.time < timestamp)
            .copied()
        else {
            return Ok(None);
        };

        let is_fresh = timestamp >= now_seconds() - 5;
        let ttl = if is_fresh {
            FRESH_PRICE_TTL_MS
        } else {
            STALE_PRICE_TTL_MS
        };
        let mut prices = self.prices.write().await;
        if prices.len() > 2_000 {
            let now = now_ms();
            prices.retain(|_, entry| entry.expires_at_ms > now);
        }
        prices.insert(
            timestamp,
            PriceCache {
                price: candle.close,
                expires_at_ms: now_ms() + ttl,
            },
        );

        Ok(Some(candle.close))
    }

    async fn fetch_klines(&self, params: &[(&str, String)]) -> Result<Vec<Candle>> {
        let mut last_error = None;
        for endpoint in ENDPOINTS {
            let mut url = reqwest::Url::parse(endpoint)?;
            {
                let mut query = url.query_pairs_mut();
                query.append_pair("symbol", SYMBOL);
                query.append_pair("interval", "1s");
                for (key, value) in params {
                    query.append_pair(key, value);
                }
            }

            match self.request_klines(url).await {
                Ok(candles) if !candles.is_empty() => return Ok(candles),
                Ok(_) => last_error = Some(anyhow::anyhow!("price feed returned no candles")),
                Err(error) => last_error = Some(error),
            }
        }
        Err(last_error.unwrap_or_else(|| anyhow::anyhow!("price feed unavailable")))
    }

    async fn request_klines(&self, url: reqwest::Url) -> Result<Vec<Candle>> {
        let response = self
            .http
            .get(url)
            .header("accept", "application/json")
            .send()
            .await?;
        if !response.status().is_success() {
            anyhow::bail!("price feed returned {}", response.status());
        }
        let rows: Vec<Vec<serde_json::Value>> = response.json().await?;
        Ok(rows.iter().filter_map(|row| parse_kline(row)).collect())
    }
}

fn parse_kline(row: &[serde_json::Value]) -> Option<Candle> {
    let number = |index: usize| {
        let value = row.get(index)?;
        match value {
            serde_json::Value::String(text) => text.parse::<f64>().ok(),
            other => other.as_f64(),
        }
    };
    let time = number(0)? / 1000.0;
    let open = number(1)?;
    let high = number(2)?;
    let low = number(3)?;
    let close = number(4)?;
    let volume = number(5).unwrap_or(0.0);
    if !time.is_finite() || !open.is_finite() || !high.is_finite() || !low.is_finite() {
        return None;
    }
    Some(Candle {
        time: time as i64,
        open,
        high,
        low,
        close,
        volume: if volume.is_finite() { volume } else { 0.0 },
    })
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

fn now_seconds() -> i64 {
    chrono::Utc::now().timestamp()
}
