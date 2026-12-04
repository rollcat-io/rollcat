//! Exact integer amounts in lamports.
//!
//! Solana balances are unsigned 64-bit integers, but balances and payouts
//! are stored as `NUMERIC(39, 0)` in Postgres so sums can never overflow. The
//! domain type is a signed `i128` because ledger entries may be negative.

use std::{
    fmt,
    ops::{Add, Sub},
    str::FromStr,
};

use async_graphql::{InputValueError, InputValueResult, Scalar, ScalarType, Value};
use bigdecimal::BigDecimal;
use num_traits::ToPrimitive;
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use sqlx::{
    Decode, Encode, Postgres, Type,
    encode::IsNull,
    error::BoxDynError,
    postgres::{PgArgumentBuffer, PgTypeInfo, PgValueRef},
};

/// A signed amount in lamports.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Amount(pub i128);

impl Amount {
    pub const ZERO: Self = Self(0);

    pub const fn new(value: i128) -> Self {
        Self(value)
    }

    pub const fn get(self) -> i128 {
        self.0
    }

    pub fn checked_mul(self, rhs: i128) -> Option<Self> {
        self.0.checked_mul(rhs).map(Self)
    }

    pub fn max(self, other: Self) -> Self {
        Self(self.0.max(other.0))
    }

    pub fn min(self, other: Self) -> Self {
        Self(self.0.min(other.0))
    }

    pub fn one_token(decimals: u8) -> Self {
        Self(10i128.saturating_pow(u32::from(decimals.min(18))))
    }

    pub fn from_f64_units(value: f64) -> Option<Self> {
        if !value.is_finite() {
            return None;
        }
        let rounded = value.round();
        if rounded < i128::MIN as f64 || rounded > i128::MAX as f64 {
            return None;
        }
        Some(Self(rounded as i128))
    }
}

impl fmt::Display for Amount {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.0)
    }
}

impl FromStr for Amount {
    type Err = String;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        let trimmed = value.trim();
        if trimmed.is_empty() {
            return Err("amount is empty".into());
        }
        trimmed
            .parse::<i128>()
            .map(Self)
            .map_err(|_| format!("`{trimmed}` is not an integer amount"))
    }
}

impl Add for Amount {
    type Output = Self;

    fn add(self, rhs: Self) -> Self::Output {
        Self(self.0.saturating_add(rhs.0))
    }
}

impl Sub for Amount {
    type Output = Self;

    fn sub(self, rhs: Self) -> Self::Output {
        Self(self.0.saturating_sub(rhs.0))
    }
}

impl From<i128> for Amount {
    fn from(value: i128) -> Self {
        Self(value)
    }
}

impl From<i64> for Amount {
    fn from(value: i64) -> Self {
        Self(i128::from(value))
    }
}

impl From<u64> for Amount {
    fn from(value: u64) -> Self {
        Self(i128::from(value))
    }
}

impl From<Amount> for BigDecimal {
    fn from(value: Amount) -> Self {
        BigDecimal::from(value.0)
    }
}

impl TryFrom<BigDecimal> for Amount {
    type Error = String;

    fn try_from(value: BigDecimal) -> Result<Self, Self::Error> {
        value
            .to_i128()
            .map(Self)
            .ok_or_else(|| "amount is outside the supported range".to_string())
    }
}

impl Serialize for Amount {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.0.to_string())
    }
}

impl<'de> Deserialize<'de> for Amount {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        #[derive(Deserialize)]
        #[serde(untagged)]
        enum Raw {
            Text(String),
            Signed(i64),
            Unsigned(u64),
        }

        match Raw::deserialize(deserializer)? {
            Raw::Text(text) => Amount::from_str(&text).map_err(serde::de::Error::custom),
            Raw::Signed(value) => Ok(Self(i128::from(value))),
            Raw::Unsigned(value) => Ok(Self(i128::from(value))),
        }
    }
}

impl Type<Postgres> for Amount {
    fn type_info() -> PgTypeInfo {
        <BigDecimal as Type<Postgres>>::type_info()
    }

    fn compatible(ty: &PgTypeInfo) -> bool {
        <BigDecimal as Type<Postgres>>::compatible(ty)
    }
}

impl<'q> Encode<'q, Postgres> for Amount {
    fn encode_by_ref(&self, buf: &mut PgArgumentBuffer) -> Result<IsNull, BoxDynError> {
        let value = BigDecimal::from(self.0);
        <BigDecimal as Encode<Postgres>>::encode_by_ref(&value, buf)
    }
}

impl Decode<'_, Postgres> for Amount {
    fn decode(value: PgValueRef<'_>) -> Result<Self, BoxDynError> {
        let decoded = <BigDecimal as Decode<Postgres>>::decode(value)?;
        decoded
            .to_i128()
            .map(Self)
            .ok_or_else(|| "numeric balance is outside the supported i128 range".into())
    }
}

#[Scalar(name = "Amount")]
impl ScalarType for Amount {
    fn parse(value: Value) -> InputValueResult<Self> {
        match value {
            Value::String(text) => Amount::from_str(&text)
                .map_err(|message| InputValueError::custom(format!("invalid Amount: {message}"))),
            Value::Number(number) => number
                .as_i64()
                .map(|value| Self(i128::from(value)))
                .ok_or_else(|| InputValueError::custom("Amount must be an integer")),
            other => Err(InputValueError::expected_type(other)),
        }
    }

    fn to_value(&self) -> Value {
        Value::String(self.0.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_formats_decimal_strings() {
        let amount: Amount = "-18446744073709551616".parse().unwrap();
        assert_eq!(amount.to_string(), "-18446744073709551616");
    }

    #[test]
    fn rejects_fractions() {
        assert!("1.5".parse::<Amount>().is_err());
    }

    #[test]
    fn one_token_respects_decimals() {
        assert_eq!(Amount::one_token(6).get(), 1_000_000);
        assert_eq!(Amount::one_token(0).get(), 1);
    }
}
