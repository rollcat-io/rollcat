use std::{sync::Arc, time::Duration};

use async_graphql::{Data, http::ALL_WEBSOCKET_PROTOCOLS, http::GraphiQLSource};
use async_graphql_axum::{GraphQLProtocol, GraphQLRequest, GraphQLResponse, GraphQLWebSocket};
use axum::{
    Json, Router,
    body::Body,
    extract::{DefaultBodyLimit, Path, State, WebSocketUpgrade},
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::{Html, IntoResponse, Response},
    routing::get,
};
use serde_json::{Value, json};
use tower_http::{
    cors::{AllowOrigin, Any, CorsLayer},
    timeout::TimeoutLayer,
    trace::TraceLayer,
};

use crate::{
    auth::authenticate,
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
        .route("/avatars/{id}", get(avatar))
        .route("/graphql", get(graphiql).post(graphql))
        .route("/graphql/ws", get(graphql_ws))
        .layer(cors)
        .layer(DefaultBodyLimit::max(1024 * 1024))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            Duration::from_secs(60),
        ))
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

/// Content-addressed profile pictures. The id is the SHA-256 of the stored
/// JPEG, so the response can be cached forever.
async fn avatar(State(api): State<Arc<Api>>, Path(id): Path<String>) -> Response {
    if !is_avatar_id(&id) {
        return StatusCode::NOT_FOUND.into_response();
    }

    match crate::db::avatars::get(&api.state.db, &id).await {
        Ok(Some(avatar)) => {
            let Ok(content_type) = HeaderValue::from_str(&avatar.content_type) else {
                return StatusCode::INTERNAL_SERVER_ERROR.into_response();
            };
            let mut response = Response::new(Body::from(avatar.bytes));
            response
                .headers_mut()
                .insert(header::CONTENT_TYPE, content_type);
            response.headers_mut().insert(
                header::CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=31536000, immutable"),
            );
            response
        }
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(error) => {
            tracing::warn!(%error, %id, "avatar lookup failed");
            StatusCode::INTERNAL_SERVER_ERROR.into_response()
        }
    }
}

fn is_avatar_id(value: &str) -> bool {
    value.len() == 64
        && value
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
}

async fn graphiql() -> Html<String> {
    Html(
        GraphiQLSource::build()
            .endpoint("/graphql")
            .title("ROLLCAT GraphQL")
            .finish(),
    )
}

async fn graphql(
    State(api): State<Arc<Api>>,
    headers: HeaderMap,
    request: GraphQLRequest,
) -> GraphQLResponse {
    let auth = authenticate(&api.state.config, &headers);
    let request = request.into_inner().data(Arc::clone(&api.state)).data(auth);

    api.schema.execute(request).await.into()
}

/// GraphQL subscription transport. The server already owns the single upstream
/// Binance websocket; this only fans its finalized candles out to clients.
async fn graphql_ws(
    State(api): State<Arc<Api>>,
    headers: HeaderMap,
    protocol: GraphQLProtocol,
    upgrade: WebSocketUpgrade,
) -> Response {
    let auth = authenticate(&api.state.config, &headers);
    let mut data = Data::default();
    data.insert(Arc::clone(&api.state));
    data.insert(auth);
    let schema = api.schema.clone();

    upgrade
        .max_message_size(256 * 1024)
        .max_frame_size(256 * 1024)
        .protocols(ALL_WEBSOCKET_PROTOCOLS)
        .on_upgrade(move |stream| async move {
            GraphQLWebSocket::new(stream, schema, protocol)
                .with_data(data)
                .serve()
                .await;
        })
        .into_response()
}

fn cors_layer(origins: &[String]) -> CorsLayer {
    let base = CorsLayer::new().allow_methods(Any).allow_headers(Any);
    if origins.is_empty() {
        // No CORS headers by default. The SvelteKit BFF talks to the API
        // server-side, and browsers only use the public anonymous websocket,
        // which is not subject to CORS. Programmatic browser clients must
        // explicitly configure CORS_ORIGINS.
        base
    } else {
        let allowed: Vec<HeaderValue> = origins
            .iter()
            .filter_map(|origin| HeaderValue::from_str(origin).ok())
            .collect();
        base.allow_origin(AllowOrigin::list(allowed))
    }
}
