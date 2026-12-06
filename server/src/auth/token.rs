use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;

type HmacSha256 = Hmac<Sha256>;

/// The subject a session token belongs to.
///
/// Wallet and guest subjects exist before a `users` row does. They are upgraded
/// transparently when the player first deposits or claims a gift.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SessionSubject {
    User(i64),
    Wallet(String),
    Guest(String),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SessionClaims {
    pub subject: SessionSubject,
    /// Referrer captured at signup and applied when the account is first
    /// persisted. Never trusted without the token signature.
    pub referrer_id: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
struct SessionPayload {
    /// `u:<id>`, `w:<wallet>`, or `g:<guest-id>`.
    k: String,
    e: i64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    r: Option<i64>,
}

pub fn create_user_session_token(
    user_id: i64,
    secret: &str,
    ttl_seconds: i64,
    now_seconds: i64,
) -> String {
    create_session_token(
        SessionSubject::User(user_id),
        None,
        secret,
        ttl_seconds,
        now_seconds,
    )
}

pub fn create_wallet_session_token(
    wallet: &str,
    referrer_id: Option<i64>,
    secret: &str,
    ttl_seconds: i64,
    now_seconds: i64,
) -> String {
    create_session_token(
        SessionSubject::Wallet(wallet.to_string()),
        referrer_id,
        secret,
        ttl_seconds,
        now_seconds,
    )
}

pub fn create_guest_session_token(
    guest_id: &str,
    referrer_id: Option<i64>,
    secret: &str,
    ttl_seconds: i64,
    now_seconds: i64,
) -> String {
    create_session_token(
        SessionSubject::Guest(guest_id.to_string()),
        referrer_id,
        secret,
        ttl_seconds,
        now_seconds,
    )
}

fn create_session_token(
    subject: SessionSubject,
    referrer_id: Option<i64>,
    secret: &str,
    ttl_seconds: i64,
    now_seconds: i64,
) -> String {
    let payload = SessionPayload {
        k: encode_subject(&subject),
        e: now_seconds + ttl_seconds,
        r: referrer_id.filter(|id| *id > 0),
    };
    let encoded =
        URL_SAFE_NO_PAD.encode(serde_json::to_vec(&payload).expect("serializable payload"));
    let signature = sign(secret, encoded.as_bytes());
    format!("{encoded}.{}", URL_SAFE_NO_PAD.encode(signature))
}

pub fn verify_session_token(token: &str, secret: &str, now_seconds: i64) -> Option<SessionClaims> {
    let (encoded, signature) = token.split_once('.')?;
    let signature = URL_SAFE_NO_PAD.decode(signature).ok()?;

    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).ok()?;
    mac.update(encoded.as_bytes());
    mac.verify_slice(&signature).ok()?;

    let payload: SessionPayload =
        serde_json::from_slice(&URL_SAFE_NO_PAD.decode(encoded).ok()?).ok()?;
    if payload.e <= now_seconds {
        return None;
    }

    let subject = decode_subject(&payload.k)?;
    Some(SessionClaims {
        subject,
        referrer_id: payload.r.filter(|id| *id > 0),
    })
}

fn encode_subject(subject: &SessionSubject) -> String {
    match subject {
        SessionSubject::User(id) => format!("u:{id}"),
        SessionSubject::Wallet(wallet) => format!("w:{wallet}"),
        SessionSubject::Guest(id) => format!("g:{id}"),
    }
}

fn decode_subject(value: &str) -> Option<SessionSubject> {
    let (kind, id) = value.split_once(':')?;
    match kind {
        "u" => {
            let id = id.parse::<i64>().ok()?;
            (id > 0).then_some(SessionSubject::User(id))
        }
        "w" => (!id.is_empty() && id.len() <= 64).then(|| SessionSubject::Wallet(id.to_string())),
        "g" => {
            let valid = (8..=64).contains(&id.len())
                && id.chars().all(|character| {
                    character.is_ascii_alphanumeric() || matches!(character, '-' | '_')
                });
            valid.then(|| SessionSubject::Guest(id.to_string()))
        }
        _ => None,
    }
}

/// Capability token for a single game subscription. The game id is already
/// public through the social feed, so the token proves the caller received the
/// id from an authenticated `play` / `pendingGame` / `game` response.
pub fn create_game_subscription_token(
    game_id: &str,
    secret: &str,
    ttl_seconds: i64,
    now_seconds: i64,
) -> String {
    let expires_at = now_seconds + ttl_seconds;
    let signature = sign(
        secret,
        game_subscription_message(game_id, expires_at).as_bytes(),
    );
    format!("{expires_at}.{}", URL_SAFE_NO_PAD.encode(signature))
}

pub fn verify_game_subscription_token(
    game_id: &str,
    token: &str,
    secret: &str,
    now_seconds: i64,
) -> bool {
    let Some((expires_at, signature)) = token.split_once('.') else {
        return false;
    };
    let Ok(expires_at) = expires_at.parse::<i64>() else {
        return false;
    };
    if expires_at <= now_seconds {
        return false;
    }
    let Ok(signature) = URL_SAFE_NO_PAD.decode(signature) else {
        return false;
    };
    let Ok(mut mac) = HmacSha256::new_from_slice(secret.as_bytes()) else {
        return false;
    };
    mac.update(game_subscription_message(game_id, expires_at).as_bytes());
    mac.verify_slice(&signature).is_ok()
}

fn game_subscription_message(game_id: &str, expires_at: i64) -> String {
    format!("game-subscription:{game_id}:{expires_at}")
}

fn sign(secret: &str, message: &[u8]) -> Vec<u8> {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC accepts any key size");
    mac.update(message);
    mac.finalize().into_bytes().to_vec()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_a_user_session_token() {
        let token = create_user_session_token(42, "secret", 60, 1_000);
        let claims = verify_session_token(&token, "secret", 1_010).unwrap();
        assert_eq!(claims.subject, SessionSubject::User(42));
        assert_eq!(claims.referrer_id, None);
    }

    #[test]
    fn round_trips_an_unregistered_wallet_token() {
        let token = create_wallet_session_token("wallet-123", Some(7), "secret", 60, 1_000);
        let claims = verify_session_token(&token, "secret", 1_010).unwrap();
        assert_eq!(
            claims.subject,
            SessionSubject::Wallet("wallet-123".to_string())
        );
        assert_eq!(claims.referrer_id, Some(7));
    }

    #[test]
    fn round_trips_an_unregistered_guest_token() {
        let token = create_guest_session_token("guest-123456", Some(9), "secret", 60, 1_000);
        let claims = verify_session_token(&token, "secret", 1_010).unwrap();
        assert_eq!(
            claims.subject,
            SessionSubject::Guest("guest-123456".to_string())
        );
        assert_eq!(claims.referrer_id, Some(9));
    }

    #[test]
    fn rejects_expired_tokens() {
        let token = create_user_session_token(42, "secret", 60, 1_000);
        assert!(verify_session_token(&token, "secret", 1_061).is_none());
    }

    #[test]
    fn game_subscription_tokens_are_scoped_to_one_game_and_expire() {
        let token = create_game_subscription_token("game-a", "secret", 60, 1_000);
        assert!(verify_game_subscription_token(
            "game-a", &token, "secret", 1_010
        ));
        assert!(!verify_game_subscription_token(
            "game-b", &token, "secret", 1_010
        ));
        assert!(!verify_game_subscription_token(
            "game-a",
            &token,
            "other-secret",
            1_010
        ));
        assert!(!verify_game_subscription_token(
            "game-a", &token, "secret", 1_061
        ));
    }

    #[test]
    fn rejects_tampered_tokens() {
        let token = create_user_session_token(42, "secret", 60, 1_000);
        let (payload, signature) = token.split_once('.').unwrap();
        let tampered = format!("x{payload}.{signature}");
        assert!(verify_session_token(&tampered, "secret", 1_010).is_none());
    }
}
