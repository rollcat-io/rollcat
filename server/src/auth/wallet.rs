use base64::{Engine, engine::general_purpose::STANDARD};
use chrono::{DateTime, SecondsFormat, Utc};
use ed25519_dalek::{Signature, VerifyingKey};

pub fn is_valid_wallet(wallet: &str) -> bool {
    bs58::decode(wallet)
        .into_vec()
        .map(|bytes| bytes.len() == 32)
        .unwrap_or(false)
}

/// Verifies the signature produced by a Solana wallet over the login message.
pub fn verify_signature(wallet: &str, message: &str, signature_base64: &str) -> bool {
    let Ok(public_key) = bs58::decode(wallet).into_vec() else {
        return false;
    };
    let Ok(public_key): Result<[u8; 32], _> = public_key.try_into() else {
        return false;
    };
    let Ok(verifying_key) = VerifyingKey::from_bytes(&public_key) else {
        return false;
    };
    let Some(signature_bytes) = decode_signature(signature_base64) else {
        return false;
    };
    let Ok(signature) = Signature::from_slice(&signature_bytes) else {
        return false;
    };
    verifying_key
        .verify_strict(message.as_bytes(), &signature)
        .is_ok()
}

fn decode_signature(value: &str) -> Option<Vec<u8>> {
    STANDARD
        .decode(value)
        .or_else(|_| base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(value))
        .ok()
}

pub fn build_login_message(
    wallet: &str,
    nonce: &str,
    domain: &str,
    issued_at: DateTime<Utc>,
    expires_at: DateTime<Utc>,
) -> String {
    let format = |value: DateTime<Utc>| value.to_rfc3339_opts(SecondsFormat::Millis, true);
    [
        "ROLLCAT - SIGN IN",
        "",
        &format!("Wallet: {wallet}"),
        &format!("Domain: {domain}"),
        &format!("Nonce: {nonce}"),
        &format!("Issued At: {}", format(issued_at)),
        &format!("Expires At: {}", format(expires_at)),
        "",
        "Signing proves you own this wallet. It will not create a transaction or cost any fees.",
    ]
    .join("\n")
}
