use std::sync::Arc;

use uuid::Uuid;

use crate::treasury::PlayDisabledReason;

pub type AppResult<T> = Result<T, AppError>;

/// GraphQL boundary error. Keeping it distinct from [`AppError`] lets us attach
/// machine-readable extensions without relying on `Display` conversions.
#[derive(Debug, Clone)]
pub struct GqlError(pub AppError);

pub type GqlResult<T> = Result<T, GqlError>;

pub fn gql_err<T>(error: AppError) -> GqlResult<T> {
    Err(GqlError(error))
}

/// Errors understood by the application. Internal details never reach clients.
#[derive(Debug, Clone, thiserror::Error)]
pub enum AppError {
    #[error("{0}")]
    BadRequest(String),
    #[error("{0}")]
    Unauthenticated(String),
    #[error("{0}")]
    RegistrationRequired(String),
    #[error("{0}")]
    Forbidden(String),
    #[error("{0}")]
    NotFound(String),
    #[error("{message}")]
    Conflict {
        message: String,
        game_id: Option<Uuid>,
    },
    #[error("{0}")]
    Disabled(PlayDisabledReason),
    #[error("{0}")]
    Unavailable(String),
    #[error("{0}")]
    Internal(Arc<anyhow::Error>),
}

impl AppError {
    pub fn bad_request(message: impl Into<String>) -> Self {
        Self::BadRequest(message.into())
    }

    pub fn not_found(message: impl Into<String>) -> Self {
        Self::NotFound(message.into())
    }

    pub fn conflict(message: impl Into<String>, game_id: Option<Uuid>) -> Self {
        Self::Conflict {
            message: message.into(),
            game_id,
        }
    }

    pub fn unavailable(message: impl Into<String>) -> Self {
        Self::Unavailable(message.into())
    }

    pub fn internal(error: impl Into<anyhow::Error>) -> Self {
        Self::Internal(Arc::new(error.into()))
    }
}

impl<T: Into<AppError>> From<T> for GqlError {
    fn from(error: T) -> Self {
        Self(error.into())
    }
}

impl From<GqlError> for async_graphql::Error {
    fn from(wrapper: GqlError) -> Self {
        let error = wrapper.0;
        let (code, message, game_id) = match &error {
            AppError::BadRequest(message) => ("BAD_USER_INPUT", message.clone(), None),
            AppError::Unauthenticated(message) => ("UNAUTHENTICATED", message.clone(), None),
            AppError::RegistrationRequired(message) => {
                ("REGISTRATION_REQUIRED", message.clone(), None)
            }
            AppError::Forbidden(message) => ("FORBIDDEN", message.clone(), None),
            AppError::NotFound(message) => ("NOT_FOUND", message.clone(), None),
            AppError::Conflict { message, game_id } => ("CONFLICT", message.clone(), *game_id),
            AppError::Disabled(reason) => {
                ("SERVICE_UNAVAILABLE", reason.message().to_string(), None)
            }
            AppError::Unavailable(message) => ("SERVICE_UNAVAILABLE", message.clone(), None),
            AppError::Internal(_) => {
                tracing::error!(error = %error, "internal server error");
                (
                    "INTERNAL_SERVER_ERROR",
                    "Something went wrong".to_string(),
                    None,
                )
            }
        };

        let reason = match &error {
            AppError::Disabled(reason) => Some(reason.as_str()),
            _ => None,
        };

        use async_graphql::ErrorExtensions;
        async_graphql::Error::new(message).extend_with(|_, extensions| {
            extensions.set("code", code);
            if let Some(game_id) = game_id {
                extensions.set("gameId", game_id.to_string());
            }
            if let Some(reason) = reason {
                extensions.set("reason", reason);
            }
        })
    }
}

impl From<sqlx::Error> for AppError {
    fn from(error: sqlx::Error) -> Self {
        Self::internal(error)
    }
}

impl From<reqwest::Error> for AppError {
    fn from(error: reqwest::Error) -> Self {
        Self::internal(error)
    }
}

impl From<anyhow::Error> for AppError {
    fn from(error: anyhow::Error) -> Self {
        Self::Internal(Arc::new(error))
    }
}
