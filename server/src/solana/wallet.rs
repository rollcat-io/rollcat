use std::{str::FromStr, sync::OnceLock};

use solana_sdk::{
    instruction::{AccountMeta, Instruction},
    pubkey::Pubkey,
    signature::Keypair,
    signer::Signer,
};

use crate::config::Config;

const SYSTEM_PROGRAM: &str = "11111111111111111111111111111111";
const TRANSFER_IX: u32 = 2;
const COMPUTE_BUDGET_PROGRAM: &str = "ComputeBudget111111111111111111111111111111";
/// Borsh discriminant of `ComputeBudgetInstruction::SetComputeUnitPrice`.
const SET_COMPUTE_UNIT_PRICE_IX: u8 = 3;

fn system_program() -> Pubkey {
    static PROGRAM: OnceLock<Pubkey> = OnceLock::new();
    *PROGRAM.get_or_init(|| Pubkey::from_str(SYSTEM_PROGRAM).expect("valid system program id"))
}

fn compute_budget_program() -> Pubkey {
    static PROGRAM: OnceLock<Pubkey> = OnceLock::new();
    *PROGRAM.get_or_init(|| {
        Pubkey::from_str(COMPUTE_BUDGET_PROGRAM).expect("valid compute budget program id")
    })
}

/// Sets the priority fee paid per compute unit, in micro-lamports. Without
/// this, a mainnet transfer can miss its short blockhash window during
/// congestion and be dropped.
pub fn set_compute_unit_price_instruction(micro_lamports: u64) -> Instruction {
    let mut data = Vec::with_capacity(9);
    data.push(SET_COMPUTE_UNIT_PRICE_IX);
    data.extend_from_slice(&micro_lamports.to_le_bytes());

    Instruction {
        program_id: compute_budget_program(),
        accounts: Vec::new(),
        data,
    }
}

/// Native SOL transfer from `from` to `to`. The source signs the transaction.
pub fn system_transfer_instruction(from: &Pubkey, to: &Pubkey, lamports: u64) -> Instruction {
    let mut data = Vec::with_capacity(12);
    data.extend_from_slice(&TRANSFER_IX.to_le_bytes());
    data.extend_from_slice(&lamports.to_le_bytes());

    Instruction {
        program_id: system_program(),
        accounts: vec![AccountMeta::new(*from, true), AccountMeta::new(*to, false)],
        data,
    }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_short_secret_keys() {
        assert!(parse_keypair("not-a-key").is_none());
    }

    #[test]
    fn builds_a_native_sol_transfer() {
        let from = Pubkey::new_from_array([1u8; 32]);
        let to = Pubkey::new_from_array([2u8; 32]);
        let instruction = system_transfer_instruction(&from, &to, 1_000_000_000);

        assert_eq!(instruction.program_id.to_string(), SYSTEM_PROGRAM);
        assert_eq!(
            instruction.data,
            vec![2, 0, 0, 0, 0, 0xca, 0x9a, 0x3b, 0, 0, 0, 0]
        );
        assert_eq!(instruction.accounts.len(), 2);
        assert!(instruction.accounts[0].is_signer);
        assert!(instruction.accounts[0].is_writable);
        assert!(!instruction.accounts[1].is_signer);
        assert!(instruction.accounts[1].is_writable);
    }

    #[test]
    fn builds_a_priority_fee_instruction() {
        let instruction = set_compute_unit_price_instruction(10_000);

        assert_eq!(instruction.program_id.to_string(), COMPUTE_BUDGET_PROGRAM);
        assert_eq!(instruction.data, vec![3, 0x10, 0x27, 0, 0, 0, 0, 0, 0]);
        assert!(instruction.accounts.is_empty());
    }
}
