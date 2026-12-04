use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;

use super::wallet::is_valid_wallet;

type HmacSha256 = Hmac<Sha256>;

#[derive(Debug, Serialize, Deserialize)]
struct SessionPayload {
    w: String,
    e: i64,
}

pub fn create_session_token(
    wallet: &str,
    secret: &str,
    ttl_seconds: i64,
    now_seconds: i64,
) -> String {
    let payload = SessionPayload {
        w: wallet.to_string(),
        e: now_seconds + ttl_seconds,
    };
    let encoded =
        URL_SAFE_NO_PAD.encode(serde_json::to_vec(&payload).expect("serializable payload"));
    let signature = sign(secret, encoded.as_bytes());
    format!("{encoded}.{}", URL_SAFE_NO_PAD.encode(signature))
}

pub fn verify_session_token(token: &str, secret: &str, now_seconds: i64) -> Option<String> {
    let (encoded, signature) = token.split_once('.')?;
    let signature = URL_SAFE_NO_PAD.decode(signature).ok()?;

    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).ok()?;
    mac.update(encoded.as_bytes());
    mac.verify_slice(&signature).ok()?;

    let payload: SessionPayload =
        serde_json::from_slice(&URL_SAFE_NO_PAD.decode(encoded).ok()?).ok()?;
    if !is_valid_wallet(&payload.w) || payload.e <= now_seconds {
        return None;
    }
    Some(payload.w)
}

/// Capability token for a single game subscription. The game id is already
/// public through the social feed, so the token proves the caller received the
/// id from an authenticated `play` / `pendingGame` / `game` response.
pub fn create_game_subscription_token(game_id: &str, secret: &str) -> String {
    URL_SAFE_NO_PAD.encode(sign(secret, game_subscription_message(game_id).as_bytes()))
}

pub fn verify_game_subscription_token(game_id: &str, token: &str, secret: &str) -> bool {
    let Ok(signature) = URL_SAFE_NO_PAD.decode(token) else {
        return false;
    };
    let Ok(mut mac) = HmacSha256::new_from_slice(secret.as_bytes()) else {
        return false;
    };
    mac.update(game_subscription_message(game_id).as_bytes());
    mac.verify_slice(&signature).is_ok()
}

fn game_subscription_message(game_id: &str) -> String {
    format!("game-subscription:{game_id}")
}

fn sign(secret: &str, message: &[u8]) -> Vec<u8> {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC accepts any key size");
    mac.update(message);
    mac.finalize().into_bytes().to_vec()
}

#[cfg(test)]
mod tests {
    use super::*;

    const WALLET: &str = "11111111111111111111111111111111";

    #[test]
    fn round_trips_a_session_token() {
        let token = create_session_token(WALLET, "secret", 60, 1_000);
        assert_eq!(
            verify_session_token(&token, "secret", 1_010),
            Some(WALLET.into())
        );
    }

    #[test]
    fn rejects_expired_tokens() {
        let token = create_session_token(WALLET, "secret", 60, 1_000);
        assert_eq!(verify_session_token(&token, "secret", 1_061), None);
    }

    #[test]
    fn game_subscription_tokens_are_scoped_to_one_game() {
        let token = create_game_subscription_token("game-a", "secret");
        assert!(verify_game_subscription_token("game-a", &token, "secret"));
        assert!(!verify_game_subscription_token("game-b", &token, "secret"));
        assert!(!verify_game_subscription_token(
            "game-a",
            &token,
            "other-secret"
        ));
    }

    #[test]
    fn rejects_tampered_tokens() {
        let token = create_session_token(WALLET, "secret", 60, 1_000);
        let (payload, signature) = token.split_once('.').unwrap();
        let tampered = format!("x{payload}.{signature}");
        assert_eq!(verify_session_token(&tampered, "secret", 1_010), None);
    }
}
