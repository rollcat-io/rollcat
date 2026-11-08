use bigdecimal::BigDecimal;

use crate::{
    amount::Amount,
    db::{Direction, GameStatus},
};

pub fn resolve_outcome(
    direction: Direction,
    start_price: &BigDecimal,
    end_price: &BigDecimal,
) -> GameStatus {
    match direction {
        Direction::Up if end_price > start_price => GameStatus::Won,
        Direction::Down if end_price < start_price => GameStatus::Won,
        _ => GameStatus::Lost,
    }
}

pub fn payout_for(stake: Amount, won: bool) -> Amount {
    if won {
        Amount(stake.get().saturating_mul(2))
    } else {
        Amount::ZERO
    }
}

#[cfg(test)]
mod tests {
    use std::str::FromStr;

    use super::*;

    fn price(value: &str) -> BigDecimal {
        BigDecimal::from_str(value).unwrap()
    }

    #[test]
    fn a_flat_price_loses_for_both_sides() {
        assert_eq!(
            resolve_outcome(Direction::Up, &price("100"), &price("100")),
            GameStatus::Lost
        );
        assert_eq!(
            resolve_outcome(Direction::Down, &price("100"), &price("100")),
            GameStatus::Lost
        );
    }

    #[test]
    fn strict_moves_pay_out() {
        assert_eq!(
            resolve_outcome(Direction::Up, &price("100"), &price("100.01")),
            GameStatus::Won
        );
        assert_eq!(
            resolve_outcome(Direction::Down, &price("100"), &price("99.99")),
            GameStatus::Won
        );
    }

    #[test]
    fn payouts_double_the_stake() {
        assert_eq!(payout_for(Amount(1_000_000), true), Amount(2_000_000));
        assert_eq!(payout_for(Amount(1_000_000), false), Amount::ZERO);
    }
}
