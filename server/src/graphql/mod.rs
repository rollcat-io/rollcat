pub mod mutation;
pub mod query;
pub mod scalars;
pub mod types;

use async_graphql::{EmptySubscription, Schema};

pub type ApiSchema = Schema<query::Query, mutation::Mutation, EmptySubscription>;

pub fn build_schema() -> ApiSchema {
    Schema::build(query::Query, mutation::Mutation, EmptySubscription)
        .limit_depth(12)
        .limit_complexity(2_000)
        .finish()
}
