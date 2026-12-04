export const GAME_FIELDS = `
	fragment GameFields on Game {
		id
		subscriptionToken
		direction
		stake
		debit
		startTs
		endTs
		startPrice
		endPrice
		startPriceTs
		endPriceTs
		status
		payout
	}
`;

export const TREASURY_FIELDS = `
	fragment TreasuryFields on TreasuryStatusView {
		address
		balance
		liabilities
		pendingPotential
		buffer
		required
		surplus
		paused
		playEnabled
		reason
		keyConfigured
		keyMatchesAddress
	}
`;

export const SESSION_FIELDS = `
	fragment SessionFields on Session {
		user {
			wallet
			name
			avatar
			balance
			totalWon
			totalSpent
			gamesPlayed
		}
		isAdmin
	}
`;

export const CONFIG_FIELDS = `
	fragment ConfigFields on PublicConfig {
		durationSeconds
		stakeAmount
		minWithdrawAmount
		withdrawFee
		withdrawFeeBps
		network
		treasuryAddress
		publicRpcUrl
		decimals
		playEnabled
		playDisabledReason
	}
`;

export const SOCIAL_FIELDS = `
	fragment SocialFields on RecentGame {
		id
		name
		avatar
		direction
		stake
		payout
		status
		startTs
		endTs
		startPrice
		endPrice
		startPriceTs
		endPriceTs
		settledAt
	}
`;

export const BOOTSTRAP_QUERY = `
	query Bootstrap {
		config { ...ConfigFields }
		me { ...SessionFields }
		leaderboard {
			winners { wallet name avatar net games }
			losers { wallet name avatar net games }
		}
		rollStats { wins losses up down side }
		recentGames(limit: 40) { ...SocialFields }
		onlineCount
		housePnl
		winningsAvailable
		market(limit: 240) {
			candles { time open high low close volume }
			source
			serverNowMs
		}
		pendingGame { ...GameFields }
	}
	${CONFIG_FIELDS}
	${SESSION_FIELDS}
	${GAME_FIELDS}
	${SOCIAL_FIELDS}
`;

export const PLAY_MUTATION = `
	mutation Play($direction: Direction!) {
		play(direction: $direction) {
			game { ...GameFields }
			balance
			serverNowMs
		}
	}
	${GAME_FIELDS}
`;

export const PENDING_GAME_QUERY = `
	query PendingGame {
		pendingGame { ...GameFields }
	}
	${GAME_FIELDS}
`;

export const GAME_QUERY = `
	query Game($id: ID!) {
		game(id: $id) {
			game { ...GameFields }
			balance
			serverNowMs
			retryAfterMs
		}
	}
	${GAME_FIELDS}
`;

export const SOCIAL_FEED_SUBSCRIPTION = `
	subscription SocialFeed {
		socialFeed {
			rollStats { wins losses up down side }
			recentGames { ...SocialFields }
			leaderboard {
				winners { wallet name avatar net games }
				losers { wallet name avatar net games }
			}
			onlineCount
			housePnl
			winningsAvailable
		}
	}
	${SOCIAL_FIELDS}
`;

export const HEARTBEAT_MUTATION = `
	mutation Heartbeat($visitorId: String!) {
		heartbeat(visitorId: $visitorId)
	}
`;

export const MARKET_QUERY = `
	query Market($limit: Int) {
		market(limit: $limit) {
			candles { time open high low close volume }
			source
			serverNowMs
		}
	}
`;

export const MARKET_CANDLES_SUBSCRIPTION = `
	subscription MarketCandles {
		candles { time open high low close volume }
	}
`;

export const GAME_SUBSCRIPTION = `
	subscription Game($id: ID!, $token: String!) {
		game(id: $id, token: $token) {
			game { ...GameFields }
			balance
			serverNowMs
			retryAfterMs
		}
	}
	${GAME_FIELDS}
`;

export const LOGIN_CHALLENGE_MUTATION = `
	mutation LoginChallenge($wallet: String!) {
		loginChallenge(wallet: $wallet) {
			nonce
			message
			expiresAt
		}
	}
`;

export const LOGIN_MUTATION = `
	mutation Login($wallet: String!, $nonce: String!, $signature: String!) {
		login(wallet: $wallet, nonce: $nonce, signature: $signature) {
			token
			user {
				wallet
				name
				avatar
				balance
				totalWon
				totalSpent
				gamesPlayed
			}
			isAdmin
		}
	}
`;

export const UPDATE_PROFILE_MUTATION = `
	mutation UpdateProfile($name: String!, $avatar: String) {
		updateProfile(name: $name, avatar: $avatar) {
			wallet
			name
			avatar
			balance
			totalWon
			totalSpent
			gamesPlayed
		}
	}
`;

export const VERIFY_DEPOSIT_MUTATION = `
	mutation VerifyDeposit($signature: String!) {
		verifyDeposit(signature: $signature) {
			signature
			amount
			balance
			alreadyCredited
		}
	}
`;

export const WITHDRAW_MUTATION = `
	mutation Withdraw($amount: Amount!, $destination: String) {
		withdraw(amount: $amount, destination: $destination) {
			signature
			confirmed
			amount
			fee
			net
			balance
		}
	}
`;

export const ADMIN_BASE_QUERY = `
	query AdminBase {
		me { ...SessionFields }
		config { ...ConfigFields }
		serverInfo {
			network
			adminWalletConfigured
			treasuryConfigured
			warnings
		}
	}
	${CONFIG_FIELDS}
	${SESSION_FIELDS}
`;

export const ADMIN_OVERVIEW_QUERY = `
	query AdminOverview {
		adminOverview {
			totals {
				users
				games
				pendingGames
				settledGames
				totalStake
				settledStake
				totalPayout
				depositsCount
				depositsUnits
				withdrawalsCount
				pendingWithdrawals
				userLiability
				pendingPotential
			}
			recentGames {
				id
				wallet
				direction
				stake
				startPrice
				endPrice
				status
				payout
				createdAt
				settledAt
			}
			recentDeposits { signature wallet amount blockTime createdAt }
			recentWithdrawals { id wallet amount signature status error createdAt }
			treasury { ...TreasuryFields }
		}
	}
	${TREASURY_FIELDS}
`;

export const SET_GAME_ENABLED_MUTATION = `
	mutation SetGameEnabled($enabled: Boolean!) {
		setGameEnabled(enabled: $enabled) { ...TreasuryFields }
	}
	${TREASURY_FIELDS}
`;

export const SET_WITHDRAW_FEE_BPS_MUTATION = `
	mutation SetWithdrawFeeBps($bps: Int!) {
		setWithdrawFeeBps(bps: $bps)
	}
`;
