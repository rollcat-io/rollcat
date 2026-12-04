pub mod mutation;
pub mod query;
pub mod scalars;
pub mod subscription;
pub mod types;

use async_graphql::Schema;

pub type ApiSchema = Schema<query::Query, mutation::Mutation, subscription::Subscription>;

pub fn build_schema() -> ApiSchema {
    // Introspection must remain unrestricted: GraphiQL fetches the schema with
    // a deeply nested query, and the API is documented for programmatic use.
    Schema::build(query::Query, mutation::Mutation, subscription::Subscription).finish()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn schema_exposes_the_candle_subscription() {
        let sdl = build_schema().sdl();
        assert!(sdl.contains("type Subscription"));
        assert!(sdl.contains("candles: CandleView!"));
        assert!(sdl.contains("socialFeed: SocialFeed!"));
        assert!(sdl.contains("game(id: ID!, token: String!)"));
        assert!(sdl.contains("updateProfile(name: String!, avatar: String)"));
        assert!(sdl.contains("guest(referralCode: String): AuthPayload!"));
        assert!(sdl.contains("linkWallet(wallet: String!, nonce: String!, signature: String!)"));
        assert!(sdl.contains("referralInfo: ReferralInfoView!"));
        assert!(sdl.contains("setReferralFeeBps(bps: Int!)"));
    }
}
