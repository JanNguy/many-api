use axum::{
    body::Body,
    extract::{DefaultBodyLimit, Request, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::Response,
    routing::{get, post},
    Json, Router,
};
use serde_json::{json, Value};
use sqlx::{
    sqlite::{
        SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous,
    },
    SqlitePool,
};
use std::{
    net::SocketAddr,
    str::FromStr,
    sync::{
        atomic::{AtomicU32, Ordering},
        Arc,
    },
    time::Duration,
};

#[derive(Clone)]
struct AppState {
    id_event: Arc<AtomicU32>,
    pool: SqlitePool,
}

async fn cors(req: Request, next: Next) -> Response {
    if req.method() == Method::OPTIONS {
        let mut response = Response::new(Body::empty());
        *response.status_mut() = StatusCode::NO_CONTENT;
        apply_cors(response.headers_mut());
        return response;
    }

    let mut response = next.run(req).await;
    apply_cors(response.headers_mut());
    response
}

fn apply_cors(headers: &mut HeaderMap) {
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_ORIGIN,
        HeaderValue::from_static("*"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_METHODS,
        HeaderValue::from_static("GET, POST, OPTIONS"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        HeaderValue::from_static("content-type"),
    );
    headers.insert(
        header::ACCESS_CONTROL_MAX_AGE,
        HeaderValue::from_static("86400"),
    );
}

async fn health() -> Json<Value> {
    Json(json!({
        "name": "Mimic",
        "version": "0.1.0",
        "status": "Running"
    }))
}

async fn receive_event(
    State(state): State<AppState>,
    Json(event): Json<Value>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let id = state.id_event.fetch_add(1, Ordering::SeqCst) + 1;
    println!("[Mimic] Event received id: {}", id);
    println!("{event:#}");

    let method = event
        .get("method")
        .or_else(|| event.pointer("/request/method"))
        .and_then(Value::as_str)
        .unwrap_or("UNKNOWN");
    let url = event
        .get("url")
        .or_else(|| event.pointer("/request/url"))
        .and_then(Value::as_str)
        .unwrap_or("");
    let status = event
        .get("status")
        .or_else(|| event.pointer("/response/status"))
        .and_then(Value::as_i64);

    let headers = match (
        event.pointer("/request/headers"),
        event.pointer("/response/headers"),
    ) {
        (None, None) => event.get("headers"),
        _ => None,
    }
    .cloned()
    .unwrap_or_else(|| {
        json!({
            "request": event.pointer("/request/headers").cloned().unwrap_or(Value::Null),
            "response": event.pointer("/response/headers").cloned().unwrap_or(Value::Null),
        })
    })
    .to_string();

    let body = event
        .pointer("/response/body")
        .and_then(Value::as_str)
        .or_else(|| event.get("body").and_then(Value::as_str))
        .or_else(|| event.pointer("/request/postData").and_then(Value::as_str));

    let result = sqlx::query(
        "INSERT INTO requests (method, url, status, headers, body) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(method)
    .bind(url)
    .bind(status)
    .bind(headers)
    .bind(body)
    .execute(&state.pool)
    .await;

    match result {
        Ok(done) => {
            let row_id = done.last_insert_rowid();
            println!("[Mimic] Event saved id: {row_id} (event #{id})");

            Ok(Json(json!({
                "success": true,
                "message": "Event received",
                "id": row_id
            })))
        }
        Err(err) => {
            eprintln!("[Mimic] Failed to save event (event #{id}): {err}");
            Err((
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({
                    "success": false,
                    "message": "Failed to save event"
                })),
            ))
        }
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let options = SqliteConnectOptions::from_str("sqlite://mimic.db")?
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .busy_timeout(Duration::from_secs(10));

    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await?;

    //faille?
    sqlx::migrate!("./migration")
        .run(&pool)
        .await?;

    let state = AppState {
        id_event: Arc::new(AtomicU32::new(0)),
        pool,
    };

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/v1/event", post(receive_event))
        .layer(DefaultBodyLimit::max(10 * 1024 * 1024))
        .layer(middleware::from_fn(cors))
        .with_state(state);

    let address = SocketAddr::from(([127, 0, 0, 1], 8765));
    let listener = tokio::net::TcpListener::bind(address)
        .await
        .expect("Failed to connect");

    println!("[Mimic] Server running on: http://{}", address);

    axum::serve(listener, app)
        .await
        .expect("Server error");

    Ok(())
}
