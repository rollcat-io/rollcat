pub mod mutation;
pub mod query;
pub mod scalars;
pub mod types;

use async_graphql::{EmptySubscription, Schema};

pub type ApiSchema = Schema<query::Query, mutation::Mutation, EmptySubscription>;

pub fn build_schema() -> ApiSchema {
    // Introspection must remain unrestricted: GraphiQL fetches the schema with
    // a deeply nested query, and the API is documented for programmatic use.
    Schema::build(query::Query, mutation::Mutation, EmptySubscription).finish()
}
