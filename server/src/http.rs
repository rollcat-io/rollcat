use std::sync::Arc;

use async_graphql::http::GraphiQLSource;
use async_graphql_axum::{GraphQLRequest, GraphQLResponse};
use axum::{
    Json, Router,
    extract::State,
    http::{HeaderMap, HeaderValue},
    response::Html,
    routing::get,
};
use serde_json::{Value, json};
use tower_http::{
    cors::{AllowOrigin, Any, CorsLayer},
    trace::TraceLayer,
};

use crate::{
    auth::{AuthContext, authenticate},
    graphql::{ApiSchema, build_schema},
    state::AppState,
};

#[derive(Clone)]
pub struct Api {
    pub state: Arc<AppState>,
    pub schema: ApiSchema,
}

pub fn new_api(state: Arc<AppState>) -> Arc<Api> {
    Arc::new(Api {
        state,
        schema: build_schema(),
    })
}

pub fn router(api: Arc<Api>) -> Router {
    let cors = cors_layer(&api.state.config.cors_origins);

    Router::new()
        .route("/healthz", get(health))
        .route("/schema.graphql", get(schema_sdl))
        .route("/graphql", get(graphiql).post(graphql))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(api)
}

async fn health() -> Json<Value> {
    Json(json!({
        "status": "ok",
        "version": env!("CARGO_PKG_VERSION"),
    }))
}

async fn schema_sdl(State(api): State<Arc<Api>>) -> String {
    api.schema.sdl()
}

async fn graphiql() -> Html<String> {
    Html(
        GraphiQLSource::build()
            .endpoint("/graphql")
            .title("ROLL INU GraphQL")
            .finish(),
    )
}

async fn graphql(
    State(api): State<Arc<Api>>,
    headers: HeaderMap,
    request: GraphQLRequest,
) -> GraphQLResponse {
    let auth = authenticate(&api.state.config, &headers);
    let request = request
        .into_inner()
        .data(Arc::clone(&api.state))
        .data(AuthContext {
            wallet: auth.wallet,
        });

    api.schema.execute(request).await.into()
}

fn cors_layer(origins: &[String]) -> CorsLayer {
    let base = CorsLayer::new().allow_methods(Any).allow_headers(Any);
    if origins.is_empty() {
        base.allow_origin(Any)
    } else {
        let allowed: Vec<HeaderValue> = origins
            .iter()
            .filter_map(|origin| HeaderValue::from_str(origin).ok())
            .collect();
        base.allow_origin(AllowOrigin::list(allowed))
    }
}
