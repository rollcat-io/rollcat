use std::{str::FromStr, sync::OnceLock};

use solana_sdk::{
    instruction::{AccountMeta, Instruction},
    pubkey::Pubkey,
    signature::Keypair,
    signer::Signer,
};

use crate::config::Config;

pub const TOKEN_2022_PROGRAM: &str = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
pub const LEGACY_TOKEN_PROGRAM: &str = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
pub const ASSOCIATED_TOKEN_PROGRAM: &str = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
pub const SYSTEM_PROGRAM: &str = "11111111111111111111111111111111";

const TRANSFER_CHECKED: u8 = 12;
const CREATE_ASSOCIATED_TOKEN_IDEMPOTENT: [u8; 1] = [1];

pub fn token_2022_program() -> Pubkey {
    static PROGRAM: OnceLock<Pubkey> = OnceLock::new();
    *PROGRAM.get_or_init(|| Pubkey::from_str(TOKEN_2022_PROGRAM).expect("valid token program id"))
}

pub fn legacy_token_program() -> Pubkey {
    static PROGRAM: OnceLock<Pubkey> = OnceLock::new();
    *PROGRAM.get_or_init(|| Pubkey::from_str(LEGACY_TOKEN_PROGRAM).expect("valid token program id"))
}

fn associated_token_program() -> Pubkey {
    static PROGRAM: OnceLock<Pubkey> = OnceLock::new();
    *PROGRAM.get_or_init(|| {
        Pubkey::from_str(ASSOCIATED_TOKEN_PROGRAM).expect("valid associated token program id")
    })
}

fn system_program() -> Pubkey {
    static PROGRAM: OnceLock<Pubkey> = OnceLock::new();
    *PROGRAM.get_or_init(|| Pubkey::from_str(SYSTEM_PROGRAM).expect("valid system program id"))
}

pub fn parse_keypair(secret: &str) -> Option<Keypair> {
    let trimmed = secret.trim();
    if trimmed.is_empty() {
        return None;
    }

    let bytes = if trimmed.starts_with('[') {
        serde_json::from_str::<Vec<u8>>(trimmed).ok()?
    } else {
        bs58::decode(trimmed).into_vec().ok()?
    };

    if bytes.len() != 64 {
        return None;
    }

    let keypair = Keypair::try_from(bytes.as_slice()).ok()?;
    let public_key = keypair.pubkey().to_bytes();
    if public_key.as_slice() != &bytes[32..] {
        return None;
    }
    Some(keypair)
}

pub fn resolve_treasury_address(config: &Config) -> Option<Pubkey> {
    if let Some(address) = config.treasury_address.as_deref() {
        return Pubkey::from_str(address).ok();
    }
    config
        .treasury_private_key
        .as_deref()
        .and_then(parse_keypair)
        .map(|keypair| keypair.pubkey())
}

pub fn treasury_key_matches_address(config: &Config) -> Option<bool> {
    let keypair = config
        .treasury_private_key
        .as_deref()
        .and_then(parse_keypair)?;
    let address = resolve_treasury_address(config)?;
    Some(keypair.pubkey() == address)
}

pub fn associated_token_address(owner: &Pubkey, mint: &Pubkey) -> Pubkey {
    associated_token_address_with_program(owner, mint, &token_2022_program())
}

pub fn associated_token_address_with_program(
    owner: &Pubkey,
    mint: &Pubkey,
    token_program: &Pubkey,
) -> Pubkey {
    Pubkey::find_program_address(
        &[owner.as_ref(), token_program.as_ref(), mint.as_ref()],
        &associated_token_program(),
    )
    .0
}

pub fn create_associated_token_idempotent_instruction(
    payer: &Pubkey,
    owner: &Pubkey,
    mint: &Pubkey,
    associated_token: &Pubkey,
) -> Instruction {
    Instruction {
        program_id: associated_token_program(),
        accounts: vec![
            AccountMeta::new(*payer, true),
            AccountMeta::new(*associated_token, false),
            AccountMeta::new_readonly(*owner, false),
            AccountMeta::new_readonly(*mint, false),
            AccountMeta::new_readonly(system_program(), false),
            AccountMeta::new_readonly(token_2022_program(), false),
        ],
        data: CREATE_ASSOCIATED_TOKEN_IDEMPOTENT.to_vec(),
    }
}

pub fn transfer_checked_instruction(
    source: &Pubkey,
    mint: &Pubkey,
    destination: &Pubkey,
    authority: &Pubkey,
    amount: u64,
    decimals: u8,
) -> Instruction {
    let mut data = Vec::with_capacity(10);
    data.push(TRANSFER_CHECKED);
    data.extend_from_slice(&amount.to_le_bytes());
    data.push(decimals);

    Instruction {
        program_id: token_2022_program(),
        accounts: vec![
            AccountMeta::new(*source, false),
            AccountMeta::new_readonly(*mint, false),
            AccountMeta::new(*destination, false),
            AccountMeta::new_readonly(*authority, true),
        ],
        data,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn derives_the_expected_associated_token_address() {
        let owner = Pubkey::new_from_array([1u8; 32]);
        let mint = Pubkey::new_from_array([2u8; 32]);
        let ata = associated_token_address(&owner, &mint);
        assert_eq!(ata, associated_token_address(&owner, &mint));
    }

    #[test]
    fn rejects_short_secret_keys() {
        assert!(parse_keypair("not-a-key").is_none());
    }
}
