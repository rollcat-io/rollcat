use sqlx::{PgConnection, PgPool};

use crate::amount::Amount;

use super::models::{
    AdminSnapshot, AdminTotals, DepositRow, GameRow, SolvencyNumbers, WithdrawalRow,
};

const TOTALS_QUERY: &str = r#"
SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM games) AS games,
    (SELECT COUNT(*) FROM games WHERE status = 'pending') AS pending_games,
    (SELECT COUNT(*) FROM games WHERE status <> 'pending') AS settled_games,
    (SELECT COALESCE(SUM(stake), 0) FROM games) AS total_stake,
    (SELECT COALESCE(SUM(stake), 0) FROM games WHERE status IN ('won', 'lost')) AS settled_stake,
    (SELECT COALESCE(SUM(payout), 0) FROM games) AS total_payout,
    (SELECT COUNT(*) FROM deposits) AS deposits_count,
    (SELECT COALESCE(SUM(amount), 0) FROM deposits) AS deposits_units,
    (SELECT COUNT(*) FROM withdrawals) AS withdrawals_count,
    (SELECT COUNT(*) FROM withdrawals WHERE status IN ('pending', 'sent')) AS pending_withdrawals,
    (SELECT COALESCE(SUM(fee), 0) FROM withdrawals WHERE status = 'confirmed') AS withdrawal_fees,
    (SELECT COALESCE(SUM(amount), 0) FROM ledger_entries
        WHERE kind = 'referral' AND currency = 'sol') AS referral_paid_sol,
    ((SELECT COALESCE(SUM(amount), 0) FROM ledger_entries WHERE currency = 'sol')
        - (SELECT COALESCE(SUM(balance), 0) FROM users)) AS sol_ledger_delta,
    ((SELECT COALESCE(SUM(amount), 0) FROM ledger_entries WHERE currency = 'cat')
        - (SELECT COALESCE(SUM(cat_balance), 0) FROM users)) AS cat_ledger_delta,
    (SELECT COALESCE(SUM(balance + cat_balance), 0) FROM users) AS user_liability,
    (SELECT COALESCE(SUM(stake * 2), 0) FROM games WHERE status = 'pending') AS pending_potential
"#;

#[derive(sqlx::FromRow)]
struct TotalsRow {
    users: i64,
    games: i64,
    pending_games: i64,
    settled_games: i64,
    total_stake: Amount,
    settled_stake: Amount,
    total_payout: Amount,
    deposits_count: i64,
    deposits_units: Amount,
    withdrawals_count: i64,
    pending_withdrawals: i64,
    withdrawal_fees: Amount,
    referral_paid_sol: Amount,
    sol_ledger_delta: Amount,
    cat_ledger_delta: Amount,
    user_liability: Amount,
    pending_potential: Amount,
}

pub async fn snapshot(pool: &PgPool) -> Result<AdminSnapshot, sqlx::Error> {
    let totals = sqlx::query_as::<_, TotalsRow>(TOTALS_QUERY)
        .fetch_one(pool)
        .await?;
    let recent_games =
        sqlx::query_as::<_, GameRow>("SELECT * FROM games ORDER BY created_at DESC LIMIT 25")
            .fetch_all(pool)
            .await?;
    let recent_deposits =
        sqlx::query_as::<_, DepositRow>("SELECT * FROM deposits ORDER BY created_at DESC LIMIT 12")
            .fetch_all(pool)
            .await?;
    let recent_withdrawals = sqlx::query_as::<_, WithdrawalRow>(
        "SELECT * FROM withdrawals ORDER BY created_at DESC LIMIT 12",
    )
    .fetch_all(pool)
    .await?;

    Ok(AdminSnapshot {
        totals: AdminTotals {
            users: totals.users,
            games: totals.games,
            pending_games: totals.pending_games,
            settled_games: totals.settled_games,
            total_stake: totals.total_stake,
            settled_stake: totals.settled_stake,
            total_payout: totals.total_payout,
            deposits_count: totals.deposits_count,
            deposits_units: totals.deposits_units,
            withdrawals_count: totals.withdrawals_count,
            pending_withdrawals: totals.pending_withdrawals,
            withdrawal_fees: totals.withdrawal_fees,
            referral_paid_sol: totals.referral_paid_sol,
            sol_ledger_delta: totals.sol_ledger_delta,
            cat_ledger_delta: totals.cat_ledger_delta,
            user_liability: totals.user_liability,
            pending_potential: totals.pending_potential,
        },
        recent_games,
        recent_deposits,
        recent_withdrawals,
    })
}

#[derive(sqlx::FromRow)]
struct SolvencyRow {
    liabilities: Amount,
    pending_potential: Amount,
}

pub async fn solvency(pool: &PgPool) -> Result<SolvencyNumbers, sqlx::Error> {
    let mut conn = pool.acquire().await?;
    solvency_conn(&mut conn).await
}

pub async fn solvency_conn(conn: &mut PgConnection) -> Result<SolvencyNumbers, sqlx::Error> {
    let row = sqlx::query_as::<_, SolvencyRow>(
        r#"
        SELECT
            (SELECT COALESCE(SUM(balance + cat_balance), 0) FROM users) AS liabilities,
            (SELECT COALESCE(SUM(stake * 2), 0) FROM games WHERE status = 'pending') AS pending_potential
        "#,
    )
    .fetch_one(conn)
    .await?;

    Ok(SolvencyNumbers {
        liabilities: row.liabilities,
        pending_potential: row.pending_potential,
    })
}
