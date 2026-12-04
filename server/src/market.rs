use std::{collections::BTreeMap, sync::Arc, time::Duration};

use anyhow::{Context, Result};
use bigdecimal::{BigDecimal, RoundingMode};
use futures_util::StreamExt;
use num_traits::FromPrimitive;
use reqwest::Client;
use tokio::sync::{Notify, RwLock, broadcast};
use tokio_tungstenite::{connect_async, tungstenite::Message};

const ENDPOINTS: [&str; 2] = [
    "https://data-api.binance.vision/api/v3/klines",
    "https://api.binance.com/api/v3/klines",
];
const WS_URLS: [&str; 2] = [
    "wss://data-stream.binance.vision/ws/solusdt@kline_1s",
    "wss://stream.binance.com:9443/ws/solusdt@kline_1s",
];
const SYMBOL: &str = "SOLUSDT";
const MARKET_TTL_MS: u64 = 900;
const WS_RECONNECT_MS: u64 = 3_500;
const WS_CONNECT_TIMEOUT: Duration = Duration::from_secs(8);
const WS_READ_TIMEOUT: Duration = Duration::from_secs(30);
const BOOK_RETENTION_SECONDS: i64 = 3_600;
const REST_RETRY_MS: u64 = 300;
const REST_LOOKUP_TIMEOUT: Duration = Duration::from_secs(2);
const HISTORY_LIMIT: &str = "500";
/// Backpressure buffer for the client-facing candle subscription. A slow
/// subscriber only misses candles; the `market` query still returns history.
const EVENT_CHANNEL_CAPACITY: usize = 256;
/// Matches `games.start_price` / `games.end_price` in the schema.
const PRICE_SCALE: i64 = 8;

#[derive(Debug, Clone, Copy, serde::Serialize)]
pub struct Candle {
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
    /// Exchange close time in milliseconds. Used to reject forming candles.
    #[serde(skip)]
    pub close_time: i64,
}

#[derive(Debug, Clone)]
pub struct MarketSnapshot {
    pub candles: Vec<Candle>,
    pub source: &'static str,
}

#[derive(Debug, Clone)]
pub struct PricePoint {
    /// Open time of the one-second candle whose close set this price.
    pub candle_time: i64,
    pub price: BigDecimal,
}

struct MarketCache {
    candles: Vec<Candle>,
    expires_at_ms: u64,
}

#[derive(Default)]
struct CandleBook {
    /// Open time -> finalized close.
    finalized: BTreeMap<i64, BigDecimal>,
    last_finalized: Option<i64>,
}

pub struct PriceFeed {
    http: Client,
    market: RwLock<Option<MarketCache>>,
    book: RwLock<CandleBook>,
    notify: Notify,
    events: broadcast::Sender<Candle>,
}

#[derive(serde::Deserialize)]
struct KlineFrame {
    k: Option<KlinePayload>,
}

#[derive(serde::Deserialize)]
struct KlinePayload {
    /// Candle open time in milliseconds.
    t: i64,
    /// Candle close time in milliseconds.
    #[serde(rename = "T", default)]
    close_time: i64,
    o: String,
    h: String,
    l: String,
    c: String,
    v: String,
    /// Whether the candle is closed. Forming candles are ignored.
    x: bool,
}

impl PriceFeed {
    pub fn new(timeout: Duration) -> Result<Arc<Self>> {
        let http = Client::builder()
            .timeout(timeout)
            .user_agent("rollcat-server/0.1")
            .build()
            .context("failed to build the price feed HTTP client")?;
        let (events, _) = broadcast::channel(EVENT_CHANNEL_CAPACITY);
        Ok(Arc::new(Self {
            http,
            market: RwLock::new(None),
            book: RwLock::new(CandleBook::default()),
            notify: Notify::new(),
            events,
        }))
    }

    /// Subscribes to every finalized candle produced by the single upstream
    /// Binance websocket. This is the only live price source clients use.
    pub fn subscribe(&self) -> broadcast::Receiver<Candle> {
        self.events.subscribe()
    }

    fn publish(&self, candle: Candle) {
        // No subscribers is the normal case; dropping the event is harmless.
        let _ = self.events.send(candle);
    }

    /// Starts the always-on Binance 1s kline ingester.
    pub fn spawn_ingester(self: &Arc<Self>) {
        let feed = Arc::clone(self);
        tokio::spawn(async move {
            feed.ingester_loop().await;
        });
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

    /// Waits for the finalized candle that closes at `boundary` (i.e. the
    /// candle opened at `boundary - 1`) and returns its close.
    pub async fn wait_for_boundary(&self, boundary: i64, timeout: Duration) -> Option<PricePoint> {
        let candle_time = boundary - 1;
        let deadline = std::time::Instant::now() + timeout;
        let mut last_rest: Option<std::time::Instant> = None;

        loop {
            if let Some(point) = self.finalized_point(candle_time).await {
                return Some(point);
            }

            let now = std::time::Instant::now();
            if now >= deadline {
                return None;
            }

            let should_rest =
                last_rest.is_none_or(|last| last.elapsed().as_millis() >= REST_RETRY_MS.into());
            if should_rest {
                last_rest = Some(now);
                match tokio::time::timeout(
                    REST_LOOKUP_TIMEOUT,
                    self.fetch_finalized_candle(candle_time),
                )
                .await
                {
                    Ok(Ok(Some(point))) => {
                        self.remember(&point).await;
                        return Some(point);
                    }
                    Ok(Ok(None)) => {}
                    Ok(Err(error)) => {
                        tracing::debug!(%error, candle_time, "price fallback failed");
                    }
                    Err(_) => {
                        tracing::debug!(candle_time, "price fallback timed out");
                    }
                }
            }

            let remaining = deadline.saturating_duration_since(std::time::Instant::now());
            let wait = remaining.min(Duration::from_millis(200));
            let _ = tokio::time::timeout(wait, self.notify.notified()).await;
        }
    }

    async fn finalized_point(&self, candle_time: i64) -> Option<PricePoint> {
        let book = self.book.read().await;
        book.finalized
            .get(&candle_time)
            .cloned()
            .map(|price| PricePoint { candle_time, price })
    }

    async fn remember(&self, point: &PricePoint) {
        {
            let mut book = self.book.write().await;
            book.finalized
                .insert(point.candle_time, point.price.clone());
            book.last_finalized = Some(
                book.last_finalized
                    .map_or(point.candle_time, |last| last.max(point.candle_time)),
            );
            let cutoff = point.candle_time - BOOK_RETENTION_SECONDS;
            book.finalized.retain(|time, _| *time >= cutoff);
        }
        self.notify.notify_waiters();
    }

    async fn remember_candles(&self, candles: Vec<Candle>) {
        let now = now_ms() as i64;
        {
            let mut book = self.book.write().await;
            for candle in candles {
                if candle.close_time <= 0 || candle.close_time >= now {
                    continue;
                }
                let Some(price) = price_decimal(candle.close) else {
                    continue;
                };
                book.finalized.insert(candle.time, price);
                book.last_finalized = Some(
                    book.last_finalized
                        .map_or(candle.time, |last| last.max(candle.time)),
                );
            }
            if let Some(last) = book.last_finalized {
                let cutoff = last - BOOK_RETENTION_SECONDS;
                book.finalized.retain(|time, _| *time >= cutoff);
            }
        }
        self.notify.notify_waiters();
    }

    async fn fetch_finalized_candle(&self, candle_time: i64) -> Result<Option<PricePoint>> {
        let candles = self
            .fetch_klines(&[
                ("startTime", (candle_time * 1000).to_string()),
                ("endTime", (candle_time * 1000 + 999).to_string()),
                ("limit", "5".to_string()),
            ])
            .await
            .context("binance price lookup failed")?;

        let now = now_ms() as i64;
        let Some(candle) = candles.into_iter().find(|candle| {
            candle.time == candle_time && candle.close_time > 0 && candle.close_time < now
        }) else {
            return Ok(None);
        };
        let Some(price) = price_decimal(candle.close) else {
            return Ok(None);
        };

        Ok(Some(PricePoint { candle_time, price }))
    }

    async fn ingester_loop(self: Arc<Self>) {
        loop {
            if let Err(error) = self.ingest().await {
                tracing::warn!(%error, "binance websocket disconnected");
            }
            tokio::time::sleep(Duration::from_millis(WS_RECONNECT_MS)).await;
        }
    }

    async fn ingest(self: &Arc<Self>) -> Result<()> {
        let mut last_error: Option<anyhow::Error> = None;
        for url in WS_URLS {
            let socket = match tokio::time::timeout(WS_CONNECT_TIMEOUT, connect_async(url)).await {
                Ok(Ok((socket, _))) => socket,
                Ok(Err(error)) => {
                    last_error = Some(error.into());
                    continue;
                }
                Err(_) => {
                    last_error = Some(anyhow::anyhow!("binance websocket connect timed out"));
                    continue;
                }
            };

            tracing::info!(url, "connected to binance kline stream");

            // Best effort: populate older finalized candles without delaying the live feed.
            let feed = Arc::clone(self);
            tokio::spawn(async move {
                if let Err(error) = feed.backfill_recent().await {
                    tracing::warn!(%error, "binance history backfill failed");
                }
            });

            let mut socket = socket;
            loop {
                let message = match tokio::time::timeout(WS_READ_TIMEOUT, socket.next()).await {
                    Ok(Some(message)) => message?,
                    Ok(None) => break,
                    Err(_) => {
                        return Err(anyhow::anyhow!("binance websocket read timed out"));
                    }
                };
                let frame = match message {
                    Message::Text(text) => serde_json::from_str::<KlineFrame>(text.as_str()),
                    Message::Binary(bytes) => serde_json::from_slice::<KlineFrame>(&bytes),
                    Message::Close(_) => break,
                    _ => continue,
                };
                let Ok(frame) = frame else {
                    continue;
                };
                let Some(kline) = frame.k else {
                    continue;
                };
                if !kline.x {
                    continue;
                }

                let Some(price) = price_from_str(&kline.c) else {
                    continue;
                };
                let candle_time = kline.t.div_euclid(1000);
                let gap_start = {
                    let book = self.book.read().await;
                    book.last_finalized
                        .filter(|last| candle_time > last + 1)
                        .map(|last| last + 1)
                };

                tracing::trace!(candle_time, close = %price, "binance candle finalized");
                self.remember(&PricePoint { candle_time, price }).await;
                if let Some(candle) = candle_from_kline(&kline) {
                    self.publish(candle);
                }

                if let Some(gap_start) = gap_start {
                    let feed = Arc::clone(self);
                    tokio::spawn(async move {
                        if let Err(error) = feed.backfill_range(gap_start, candle_time - 1).await {
                            tracing::warn!(%error, "binance gap backfill failed");
                        }
                    });
                }
            }

            return Ok(());
        }

        Err(last_error.unwrap_or_else(|| anyhow::anyhow!("binance websocket unavailable")))
    }

    async fn backfill_recent(&self) -> Result<()> {
        let candles = self
            .fetch_klines(&[("limit", HISTORY_LIMIT.to_string())])
            .await
            .context("binance history request failed")?;
        self.remember_candles(candles).await;
        Ok(())
    }

    async fn backfill_range(&self, start: i64, end: i64) -> Result<()> {
        if end < start {
            return Ok(());
        }
        let candles = self
            .fetch_klines(&[
                ("startTime", (start * 1000).to_string()),
                ("endTime", (end * 1000 + 999).to_string()),
                ("limit", "1000".to_string()),
            ])
            .await
            .context("binance gap request failed")?;
        self.remember_candles(candles).await;
        Ok(())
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

/// Builds a full candle from a closed websocket kline frame. The close is
/// parsed again as an exact decimal by the caller when it sets the price.
fn candle_from_kline(kline: &KlinePayload) -> Option<Candle> {
    let open = kline.o.parse::<f64>().ok()?;
    let high = kline.h.parse::<f64>().ok()?;
    let low = kline.l.parse::<f64>().ok()?;
    let close = kline.c.parse::<f64>().ok()?;
    let volume = kline.v.parse::<f64>().unwrap_or(0.0);
    if close <= 0.0 || ![open, high, low, close].into_iter().all(f64::is_finite) {
        return None;
    }
    Some(Candle {
        time: kline.t.div_euclid(1000),
        open,
        high,
        low,
        close,
        volume: if volume.is_finite() { volume } else { 0.0 },
        close_time: kline.close_time,
    })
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
    let close_time = number(6).unwrap_or(0.0);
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
        close_time: close_time as i64,
    })
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

/// Quantizes to the database scale before an outcome is decided. Without this,
/// the binary float tail of a quote (for example 70.68000000000000682) could
/// beat an equal stored price and turn a flat round into a win.
fn price_decimal(price: f64) -> Option<BigDecimal> {
    BigDecimal::from_f64(price)
        .map(|value| value.with_scale_round(PRICE_SCALE, RoundingMode::HalfUp))
}

/// Parses the exchange's exact decimal string, avoiding the float tail entirely.
fn price_from_str(value: &str) -> Option<BigDecimal> {
    value
        .parse::<BigDecimal>()
        .ok()
        .map(|price| price.with_scale_round(PRICE_SCALE, RoundingMode::HalfUp))
}

#[cfg(test)]
mod tests {
    use std::str::FromStr;

    use crate::db::{Direction, GameStatus};
    use crate::game::resolve_outcome;

    use super::*;

    #[tokio::test]
    async fn finalized_candles_reach_subscribers() {
        let feed = PriceFeed::new(Duration::from_secs(1)).unwrap();
        let mut receiver = feed.subscribe();

        feed.publish(Candle {
            time: 1,
            open: 1.0,
            high: 2.0,
            low: 0.5,
            close: 1.5,
            volume: 3.0,
            close_time: 1_999,
        });

        let received = receiver.recv().await.unwrap();
        assert_eq!(received.time, 1);
        assert_eq!(received.close, 1.5);
    }

    #[test]
    fn closed_kline_becomes_a_candle() {
        let kline = KlinePayload {
            t: 1_700_000_000_000,
            close_time: 1_700_000_000_999,
            o: "100.50".to_string(),
            h: "100.90".to_string(),
            l: "100.10".to_string(),
            c: "100.60".to_string(),
            v: "3.2".to_string(),
            x: true,
        };
        let candle = candle_from_kline(&kline).unwrap();
        assert_eq!(candle.time, 1_700_000_000);
        assert_eq!(candle.close, 100.6);
        assert_eq!(candle.close_time, 1_700_000_000_999);
    }

    #[test]
    fn prices_are_quantized_before_comparison() {
        let start = BigDecimal::from_str("70.68000000").unwrap();
        let end = price_from_str("70.68000000").unwrap();

        assert_eq!(end, start);
        assert_eq!(
            resolve_outcome(Direction::Up, &start, &end),
            GameStatus::Lost
        );
        assert_eq!(
            resolve_outcome(Direction::Up, &start, &price_from_str("70.69").unwrap()),
            GameStatus::Won
        );
    }
}
