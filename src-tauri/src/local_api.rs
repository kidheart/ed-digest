use crate::core::providers::list_providers;
use crate::store::Store;
use crate::summarizer::answer_knowledge;
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, Method, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::sync::Mutex;
use tower_http::cors::{Any, CorsLayer};

#[derive(Clone)]
pub struct ApiState {
    pub store: Arc<parking_lot::Mutex<Store>>,
    pub run_now: Arc<dyn Fn() -> std::pin::Pin<Box<dyn std::future::Future<Output = Value> + Send>> + Send + Sync>,
}

fn public_settings(settings: &Value) -> Value {
    let mut safe = settings.clone();
    if let Value::Object(ref mut map) = safe {
        let has_ed = !settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("").is_empty();
        let has_ai = !settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("").is_empty();
        map.remove("edToken");
        map.remove("aiApiKey");
        map.remove("localApiToken");
        map.remove("secrets");
        map.insert("hasEdToken".into(), json!(has_ed));
        map.insert("hasAiApiKey".into(), json!(has_ai));
    }
    safe
}

fn unauthorized() -> (StatusCode, Json<Value>) {
    (StatusCode::UNAUTHORIZED, Json(json!({ "ok": false, "error": "Unauthorized" })))
}

fn check_auth(headers: &HeaderMap, token: &str) -> bool {
    headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        == Some(&format!("Bearer {token}"))
}

async fn health(State(state): State<ApiState>) -> impl IntoResponse {
    let onboarding = state.store.lock().get_settings().get("onboardingComplete").and_then(|v| v.as_bool()).unwrap_or(false);
    Json(json!({ "ok": true, "service": "ed-digest", "version": 1, "onboardingComplete": onboarding }))
}

async fn providers() -> impl IntoResponse {
    Json(json!({ "providers": list_providers() }))
}

async fn settings_handler(State(state): State<ApiState>, headers: HeaderMap) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    Json(public_settings(&settings)).into_response()
}

async fn courses(State(state): State<ApiState>, headers: HeaderMap) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    Json(json!({ "courses": settings.get("selectedCourses").unwrap_or(&json!([])) })).into_response()
}

#[derive(Deserialize)]
struct DigestsQuery {
    #[serde(rename = "courseId")]
    course_id: Option<String>,
}

async fn digests(State(state): State<ApiState>, headers: HeaderMap, Query(q): Query<DigestsQuery>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let list = state.store.lock().list_digests(q.course_id.as_deref());
    Json(json!({ "digests": list })).into_response()
}

async fn digest_one(State(state): State<ApiState>, headers: HeaderMap, Path(id): Path<String>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    match state.store.lock().get_digest(&id) {
        Some(d) => Json(d).into_response(),
        None => (StatusCode::NOT_FOUND, Json(json!({ "error": "Not found" }))).into_response(),
    }
}

#[derive(Deserialize)]
struct HoursQuery {
    hours: Option<String>,
}

async fn today(State(state): State<ApiState>, headers: HeaderMap, Query(q): Query<HoursQuery>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let hours = q.hours.and_then(|h| h.parse().ok()).unwrap_or(24.0);
    Json(state.store.lock().list_priority_feed(hours)).into_response()
}

async fn actions(State(state): State<ApiState>, headers: HeaderMap) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    Json(json!({ "actions": state.store.lock().list_actions() })).into_response()
}

async fn attention(State(state): State<ApiState>, headers: HeaderMap) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let att = state.store.lock().get_attention();
    Json(serde_json::to_value(att).unwrap_or(json!({}))).into_response()
}

async fn attention_thread(State(state): State<ApiState>, headers: HeaderMap, Json(body): Json<Value>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let key = body.get("key").and_then(|v| v.as_str()).unwrap_or("");
    let patch = body.get("patch").cloned().unwrap_or(json!({}));
    match state.store.lock().update_thread_attention(key, &patch) {
        Ok(attention) => Json(json!({ "ok": true, "attention": attention })).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "ok": false, "error": e }))).into_response(),
    }
}

async fn attention_viewed(State(state): State<ApiState>, headers: HeaderMap, Json(body): Json<Value>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let keys: Vec<String> = body
        .get("keys")
        .and_then(|v| v.as_array())
        .map(|arr| arr.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect())
        .unwrap_or_default();
    match state.store.lock().mark_feed_viewed(&keys) {
        Ok(attention) => Json(json!({ "ok": true, "attention": attention })).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "ok": false, "error": e }))).into_response(),
    }
}

#[derive(Deserialize)]
struct SearchQuery {
    q: Option<String>,
    #[serde(rename = "courseId")]
    course_id: Option<String>,
    limit: Option<String>,
}

async fn knowledge_search(State(state): State<ApiState>, headers: HeaderMap, Query(q): Query<SearchQuery>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let limit = q.limit.and_then(|l| l.parse().ok()).unwrap_or(30);
    let results = state
        .store
        .lock()
        .search_knowledge(q.q.as_deref().unwrap_or(""), q.course_id.as_deref(), limit);
    Json(json!({ "results": results })).into_response()
}

async fn knowledge_ask(State(state): State<ApiState>, headers: HeaderMap, Json(body): Json<Value>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let query = body.get("query").and_then(|v| v.as_str()).unwrap_or("");
    let options = body.get("options").cloned().unwrap_or(json!({}));
    let course_id = options.get("courseId").and_then(|v| v.as_str());
    let results = state.store.lock().search_knowledge(query, course_id, 20);
    if results.is_empty() {
        return Json(json!({ "ok": true, "answer": "", "confidence": "low", "sources": [], "results": [] })).into_response();
    }
    let ai = settings.get("ai").cloned().unwrap_or(json!({}));
    let api_key = settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("");
    let lang = settings.get("summaryLanguage").and_then(|v| v.as_str()).unwrap_or("zh-CN");
    match answer_knowledge(&ai, api_key, query, &results, lang).await {
        Ok(mut answer) => {
            if let Value::Object(ref mut map) = answer {
                map.insert("ok".into(), json!(true));
                map.insert("results".into(), json!(results));
            }
            Json(answer).into_response()
        }
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "ok": false, "error": e }))).into_response(),
    }
}

async fn ignored_get(State(state): State<ApiState>, headers: HeaderMap) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    Json(json!({ "ignoredThreads": settings.get("ignoredThreads").unwrap_or(&json!([])) })).into_response()
}

async fn ignored_post(State(state): State<ApiState>, headers: HeaderMap, Json(thread): Json<Value>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    match state.store.lock().ignore_thread(&thread) {
        Ok(ignored) => Json(json!({ "ok": true, "ignoredThreads": ignored })).into_response(),
        Err(e) => (StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": e }))).into_response(),
    }
}

async fn ignored_restore(State(state): State<ApiState>, headers: HeaderMap, Path(key): Path<String>) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let decoded = urlencoding_decode(&key);
    match state.store.lock().restore_thread(&decoded) {
        Ok(ignored) => Json(json!({ "ok": true, "ignoredThreads": ignored })).into_response(),
        Err(e) => (StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": e }))).into_response(),
    }
}

fn urlencoding_decode(s: &str) -> String {
    percent_encoding::percent_decode_str(s).decode_utf8_lossy().to_string()
}

async fn runs_latest(State(state): State<ApiState>, headers: HeaderMap) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    Json(json!({ "run": state.store.lock().get_last_run() })).into_response()
}

async fn runs_post(State(state): State<ApiState>, headers: HeaderMap) -> impl IntoResponse {
    let settings = state.store.lock().get_settings();
    let token = settings.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("");
    if !check_auth(&headers, token) {
        return unauthorized().into_response();
    }
    let result = (state.run_now)().await;
    let status = if result.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
        StatusCode::ACCEPTED
    } else {
        StatusCode::CONFLICT
    };
    (status, Json(result)).into_response()
}

pub async fn start_local_api(store: Arc<parking_lot::Mutex<Store>>, run_now: Arc<dyn Fn() -> std::pin::Pin<Box<dyn std::future::Future<Output = Value> + Send>> + Send + Sync>) -> Option<tokio::task::JoinHandle<()>> {
    let settings = store.lock().get_settings();
    if !settings.pointer("/localApi/enabled").and_then(|v| v.as_bool()).unwrap_or(true) {
        return None;
    }
    let port = settings.pointer("/localApi/port").and_then(|v| v.as_u64()).unwrap_or(47831) as u16;
    let allow_lan = settings.pointer("/localApi/allowLan").and_then(|v| v.as_bool()).unwrap_or(false);
    let host = if allow_lan { [0, 0, 0, 0] } else { [127, 0, 0, 1] };
    let state = ApiState { store, run_now };
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers(Any);
    let app = Router::new()
        .route("/api/v1/health", get(health))
        .route("/api/v1/providers", get(providers))
        .route("/api/v1/settings", get(settings_handler))
        .route("/api/v1/courses", get(courses))
        .route("/api/v1/digests", get(digests))
        .route("/api/v1/digests/{id}", get(digest_one))
        .route("/api/v1/today", get(today))
        .route("/api/v1/actions", get(actions))
        .route("/api/v1/attention", get(attention))
        .route("/api/v1/attention/thread", post(attention_thread))
        .route("/api/v1/attention/viewed", post(attention_viewed))
        .route("/api/v1/knowledge/search", get(knowledge_search))
        .route("/api/v1/knowledge/ask", post(knowledge_ask))
        .route("/api/v1/ignored-threads", get(ignored_get).post(ignored_post))
        .route("/api/v1/ignored-threads/{key}/restore", post(ignored_restore))
        .route("/api/v1/runs/latest", get(runs_latest))
        .route("/api/v1/runs", post(runs_post))
        .layer(cors)
        .with_state(state);

    let addr = SocketAddr::from((host, port));
    let handle = tokio::spawn(async move {
        let listener = match tokio::net::TcpListener::bind(addr).await {
            Ok(l) => l,
            Err(e) => {
                eprintln!("local API bind failed: {e}");
                return;
            }
        };
        let _ = axum::serve(listener, app).await;
    });
    // Keep a reference so Drop doesn't matter - caller owns JoinHandle
    let _keepalive = Arc::new(Mutex::new(()));
    let _ = _keepalive;
    Some(handle)
}
