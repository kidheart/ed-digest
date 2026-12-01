use crate::core::calendar::action_to_ics;
use crate::core::endpoints::{feedback_upload_url, update_feed_url, FEEDBACK_EMAIL};
use crate::core::providers::list_providers;
use crate::diagnostics::{build_mailto, create_diagnostic_package, upload_diagnostic_package, write_crash_report};
use crate::digest::{initialize_baseline, run_digest, scan_ed_courses};
use crate::local_api::start_local_api;
use crate::logger::AppLogger;
use crate::migrate::migrate_from_electron;
use crate::store::Store;
use crate::summarizer::{answer_knowledge, test_provider as ai_test_provider};
use parking_lot::Mutex;
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;

pub struct AppState {
    pub store: Arc<Mutex<Store>>,
    pub logger: Arc<AppLogger>,
    pub running: AtomicBool,
    pub last_scheduled_key: Mutex<String>,
    pub api_handle: Mutex<Option<tokio::task::JoinHandle<()>>>,
    pub migrate_message: Mutex<Option<String>>,
}

fn emit_progress(app: &AppHandle, payload: Value) {
    let _ = app.emit("progress", payload);
}

async fn do_run(app: AppHandle, reason: &str) -> Value {
    let state = app.state::<AppState>();
    if state.running.swap(true, Ordering::SeqCst) {
        return json!({ "ok": false, "error": "已有任务在运行中" });
    }
    let settings = state.store.lock().get_settings();
    if !settings.get("onboardingComplete").and_then(|v| v.as_bool()).unwrap_or(false) {
        state.running.store(false, Ordering::SeqCst);
        return json!({ "ok": false, "error": "请先完成首次使用向导" });
    }
    if settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
        state.running.store(false, Ordering::SeqCst);
        return json!({ "ok": false, "error": "请先填写 Ed Token" });
    }

    let app2 = app.clone();
    emit_progress(&app, json!({ "stage": "start", "message": format!("开始检查（{reason}）…") }));
    let st = state.store.lock().get_state();
    let result = run_digest(&settings, &st, Arc::new(move |payload| emit_progress(&app2, payload))).await;
    state.running.store(false, Ordering::SeqCst);

    match result {
        Ok(result) => {
            let digests = result.get("digests").and_then(|v| v.as_array()).cloned().unwrap_or_default();
            let new_state = result.get("newState").cloned().unwrap_or(json!({}));
            let run = result.get("run").cloned().unwrap_or(json!({}));
            {
                let store = state.store.lock();
                let _ = store.save_digests(&digests);
                let _ = store.save_state(&new_state);
                let _ = store.save_run(&run);
            }
            let updated = run.get("updatedThreads").and_then(|v| v.as_i64()).unwrap_or(0);
            emit_progress(
                &app,
                json!({
                    "stage": "complete",
                    "message": if updated > 0 {
                        format!("完成：{updated} 个帖子有更新")
                    } else {
                        "完成：没有新帖子或新回复".into()
                    }
                }),
            );
            let _ = app.emit("digests-ready", run.clone());
            maybe_notify(&app, &result, reason);
            json!({ "ok": true, "run": run })
        }
        Err(e) => {
            state.logger.error("run", &e);
            emit_progress(&app, json!({ "stage": "error", "message": format!("失败：{e}") }));
            let _ = app.emit("app-error", json!({ "kind": "run", "message": e }));
            json!({ "ok": false, "error": e })
        }
    }
}

fn maybe_notify(app: &AppHandle, result: &Value, reason: &str) {
    if reason == "手动触发" {
        return;
    }
    let state = app.state::<AppState>();
    let attention = state.store.lock().get_attention();
    let policy = &attention.notification_policy;
    let digests = result.get("digests").and_then(|v| v.as_array()).cloned().unwrap_or_default();
    let mut selected = Vec::new();
    for digest in digests {
        let course_id = digest.get("courseId").map(|v| match v {
            Value::String(s) => s.clone(),
            other => other.to_string(),
        }).unwrap_or_default();
        for thread in digest.get("threadSummaries").and_then(|v| v.as_array()).cloned().unwrap_or_default() {
            let enriched = crate::core::attention::apply_priority_preferences(&thread, &course_id, &attention);
            if enriched.pointer("/attention/isRead").and_then(|v| v.as_bool()).unwrap_or(false) {
                continue;
            }
            if enriched.pointer("/attention/isSnoozed").and_then(|v| v.as_bool()).unwrap_or(false) {
                continue;
            }
            let priority = enriched.get("priority").and_then(|v| v.as_str()).unwrap_or("normal");
            let notify = (priority == "urgent" && policy.urgent) || (priority == "important" && policy.important);
            if notify {
                selected.push((enriched, digest.clone()));
            }
        }
    }
    if selected.is_empty() {
        return;
    }
    let title = if selected.iter().any(|(t, _)| t.get("priority").and_then(|v| v.as_str()) == Some("urgent")) {
        format!("Ed Digest · {} 条紧急更新", selected.len())
    } else {
        format!("Ed Digest · {} 条重要更新", selected.len())
    };
    let body = selected
        .iter()
        .take(3)
        .map(|(thread, digest)| {
            format!(
                "{}：{}",
                digest.get("courseCode").and_then(|v| v.as_str()).or_else(|| digest.get("title").and_then(|v| v.as_str())).unwrap_or(""),
                thread.get("oneLine").and_then(|v| v.as_str()).unwrap_or("")
            )
        })
        .collect::<Vec<_>>()
        .join("\n");
    let _ = app
        .notification()
        .builder()
        .title(title)
        .body(body)
        .show();
}

pub async fn restart_local_api(app: AppHandle) {
    let state = app.state::<AppState>();
    if let Some(handle) = state.api_handle.lock().take() {
        handle.abort();
    }
    let store = state.store.clone();
    let app_clone = app.clone();
    let run_now: Arc<dyn Fn() -> std::pin::Pin<Box<dyn std::future::Future<Output = Value> + Send>> + Send + Sync> =
        Arc::new(move || {
            let app = app_clone.clone();
            Box::pin(async move { do_run(app, "本地 API").await })
        });
    if let Some(handle) = start_local_api(store, run_now).await {
        *state.api_handle.lock() = Some(handle);
    }
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Value {
    state.store.lock().get_settings()
}

#[tauri::command]
pub fn get_providers() -> Value {
    json!(list_providers())
}

#[tauri::command]
pub fn get_courses(state: State<'_, AppState>) -> Value {
    state.store.lock().get_courses()
}

#[tauri::command]
pub fn get_last_run(state: State<'_, AppState>) -> Value {
    state.store.lock().get_last_run()
}

#[tauri::command]
pub async fn save_settings(app: AppHandle, state: State<'_, AppState>, settings: Value) -> Result<Value, String> {
    state.store.lock().save_settings(&settings)?;
    restart_local_api(app).await;
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub async fn scan_courses(state: State<'_, AppState>, token: String) -> Result<Value, String> {
    let preferred = state
        .store
        .lock()
        .get_settings()
        .get("edRegion")
        .and_then(|v| v.as_str())
        .unwrap_or("auto")
        .to_string();
    let result = scan_ed_courses(&token, &preferred).await?;
    if let Some(courses) = result.get("courses") {
        let _ = state.store.lock().save_courses(courses);
    }
    let mut out = result;
    if let Value::Object(ref mut map) = out {
        map.insert("ok".into(), json!(true));
    }
    Ok(out)
}

#[tauri::command]
pub async fn test_provider(ai: Value, api_key: String) -> Result<Value, String> {
    ai_test_provider(&ai, &api_key).await
}

#[tauri::command]
pub async fn complete_onboarding(app: AppHandle, state: State<'_, AppState>, settings: Value) -> Result<Value, String> {
    if settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
        return Err("请填写 Ed Token".into());
    }
    if settings
        .get("selectedCourseIds")
        .and_then(|v| v.as_array())
        .map(|a| a.is_empty())
        .unwrap_or(true)
    {
        return Err("请至少选择一门课程".into());
    }
    let previous = state.store.lock().get_settings();
    let previous_ids: std::collections::HashSet<String> = previous
        .get("selectedCourseIds")
        .and_then(|v| v.as_array())
        .map(|arr| arr.iter().map(|v| v.to_string()).collect())
        .unwrap_or_default();
    let added: Vec<String> = settings
        .get("selectedCourseIds")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                })
                .filter(|id| !previous_ids.contains(id))
                .collect()
        })
        .unwrap_or_default();

    let mut next = settings;
    if let Value::Object(ref mut map) = next {
        map.insert("onboardingComplete".into(), json!(true));
        if map.get("localApiToken").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
            map.insert(
                "localApiToken".into(),
                previous.get("localApiToken").cloned().unwrap_or(json!("")),
            );
        }
    }
    state.store.lock().save_settings(&next)?;

    let initial_mode = next.get("initialSyncMode").and_then(|v| v.as_str()).unwrap_or("fromNow");
    let prev_complete = previous.get("onboardingComplete").and_then(|v| v.as_bool()).unwrap_or(false);
    if initial_mode == "fromNow" && (!prev_complete || !added.is_empty()) {
        let mut baseline_settings = next.clone();
        if prev_complete {
            if let Value::Object(ref mut map) = baseline_settings {
                map.insert("selectedCourseIds".into(), json!(added));
            }
        }
        let app2 = app.clone();
        let st = state.store.lock().get_state();
        let baseline = initialize_baseline(&baseline_settings, &st, Arc::new(move |payload| emit_progress(&app2, payload))).await?;
        state.store.lock().save_state(&baseline)?;
    }
    restart_local_api(app).await;
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub async fn run_now(app: AppHandle) -> Value {
    do_run(app, "手动触发").await
}

#[tauri::command]
pub fn list_digests(state: State<'_, AppState>, course_id: Option<String>) -> Value {
    json!(state.store.lock().list_digests(course_id.as_deref()))
}

#[tauri::command]
pub fn get_digest(state: State<'_, AppState>, id: String) -> Value {
    state.store.lock().get_digest(&id).unwrap_or(Value::Null)
}

#[tauri::command]
pub fn get_priority_feed(state: State<'_, AppState>, hours: Option<f64>) -> Value {
    state.store.lock().list_priority_feed(hours.unwrap_or(24.0))
}

#[tauri::command]
pub fn get_actions(state: State<'_, AppState>) -> Value {
    json!(state.store.lock().list_actions())
}

#[tauri::command]
pub fn get_attention(state: State<'_, AppState>) -> Value {
    serde_json::to_value(state.store.lock().get_attention()).unwrap_or(json!({}))
}

#[tauri::command]
pub fn update_thread_attention(state: State<'_, AppState>, key: String, patch: Value) -> Result<Value, String> {
    let attention = state.store.lock().update_thread_attention(&key, &patch)?;
    Ok(json!({ "ok": true, "attention": attention }))
}

#[tauri::command]
pub fn toggle_completed_action(state: State<'_, AppState>, key: String, action_id: String) -> Result<Value, String> {
    let attention = state.store.lock().toggle_completed_action(&key, &action_id)?;
    Ok(json!({ "ok": true, "attention": attention }))
}

#[tauri::command]
pub fn mark_feed_viewed(state: State<'_, AppState>, keys: Vec<String>) -> Result<Value, String> {
    let attention = state.store.lock().mark_feed_viewed(&keys)?;
    Ok(json!({ "ok": true, "attention": attention }))
}

#[tauri::command]
pub fn update_course_rule(state: State<'_, AppState>, course_id: String, rule: Value) -> Result<Value, String> {
    let rule = state.store.lock().update_course_rule(&course_id, &rule)?;
    Ok(json!({ "ok": true, "rule": rule }))
}

#[tauri::command]
pub fn update_notification_policy(state: State<'_, AppState>, policy: Value) -> Result<Value, String> {
    let policy = state.store.lock().update_notification_policy(&policy)?;
    Ok(json!({ "ok": true, "policy": policy }))
}

fn option_course_id(options: &Option<Value>) -> Option<String> {
    options.as_ref().and_then(|o| o.get("courseId")).and_then(|v| match v {
        Value::String(s) if !s.trim().is_empty() => Some(s.trim().to_string()),
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    })
}

#[tauri::command]
pub fn search_knowledge(state: State<'_, AppState>, query: String, options: Option<Value>) -> Value {
    let course_id = option_course_id(&options);
    let limit = options
        .as_ref()
        .and_then(|o| o.get("limit").and_then(|v| v.as_u64()))
        .unwrap_or(30) as usize;
    json!({
        "ok": true,
        "results": state.store.lock().search_knowledge(&query, course_id.as_deref(), limit)
    })
}

#[tauri::command]
pub async fn ask_knowledge(state: State<'_, AppState>, query: String, options: Option<Value>) -> Result<Value, String> {
    let settings = state.store.lock().get_settings();
    let provider_id = settings.pointer("/ai/providerId").and_then(|v| v.as_str()).unwrap_or("");
    if settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("").is_empty() && provider_id != "ollama" {
        return Err("请先配置摘要模型".into());
    }
    let course_id = option_course_id(&options);
    let results = state.store.lock().search_knowledge(&query, course_id.as_deref(), 20);
    if results.is_empty() {
        return Ok(json!({ "ok": true, "answer": "", "confidence": "low", "sources": [], "results": [] }));
    }
    let ai = settings.get("ai").cloned().unwrap_or(json!({}));
    let api_key = settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let lang = settings.get("summaryLanguage").and_then(|v| v.as_str()).unwrap_or("zh-CN").to_string();
    let mut answer = answer_knowledge(&ai, &api_key, &query, &results, &lang).await?;
    if let Value::Object(ref mut map) = answer {
        map.insert("ok".into(), json!(true));
        map.insert("results".into(), json!(results));
    }
    Ok(answer)
}

#[tauri::command]
pub async fn export_action_calendar(app: AppHandle, action: Value, context: Value) -> Result<Value, String> {
    let ics = action_to_ics(&action, &context)?;
    let suggested = format!(
        "{}.ics",
        action
            .get("title")
            .and_then(|v| v.as_str())
            .unwrap_or("ed-digest-action")
            .chars()
            .map(|c| if "<>:\"/\\|?*".contains(c) { '-' } else { c })
            .take(70)
            .collect::<String>()
    );
    let path = app
        .dialog()
        .file()
        .set_file_name(&suggested)
        .add_filter("Calendar event", &["ics"])
        .blocking_save_file();
    let Some(path) = path else {
        return Ok(json!({ "ok": false, "canceled": true }));
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path, ics).map_err(|e| e.to_string())?;
    Ok(json!({ "ok": true, "filePath": path.to_string_lossy() }))
}

#[tauri::command]
pub fn ignore_thread(state: State<'_, AppState>, thread: Value) -> Result<Value, String> {
    let ignored = state.store.lock().ignore_thread(&thread)?;
    Ok(json!({ "ok": true, "ignoredThreads": ignored }))
}

#[tauri::command]
pub fn restore_thread(state: State<'_, AppState>, key: String) -> Result<Value, String> {
    let ignored = state.store.lock().restore_thread(&key)?;
    Ok(json!({ "ok": true, "ignoredThreads": ignored }))
}

#[tauri::command]
pub fn app_info(app: AppHandle, state: State<'_, AppState>) -> Value {
    let settings = state.store.lock().get_settings();
    let port = settings.pointer("/localApi/port").and_then(|v| v.as_u64()).unwrap_or(47831);
    let feed = settings
        .pointer("/update/feedUrl")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(update_feed_url);
    let upload = settings
        .pointer("/feedback/uploadUrl")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(feedback_upload_url);
    let migrate = state.migrate_message.lock().clone();
    json!({
        "version": app.package_info().version.to_string(),
        "feedbackEmail": FEEDBACK_EMAIL,
        "feedbackUploadConfigured": !upload.is_empty(),
        "updateFeedUrl": feed,
        "updateFeedConfigured": !feed.is_empty(),
        "apiUrl": format!("http://127.0.0.1:{port}/api/v1"),
        "lanUrls": [],
        "engine": "tauri",
        "migrateMessage": migrate,
    })
}

#[tauri::command]
pub fn report_renderer_error(state: State<'_, AppState>, payload: Value) -> Value {
    state.logger.error("renderer", &payload.to_string());
    let allow = state
        .store
        .lock()
        .get_settings()
        .pointer("/privacy/crashReports")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    if allow {
        let _ = write_crash_report(&state.store.lock().base_dir, &payload);
    }
    json!({ "ok": true })
}

#[tauri::command]
pub fn prepare_feedback(state: State<'_, AppState>, note: Option<String>) -> Result<Value, String> {
    create_diagnostic_package(&state.store.lock(), note.as_deref().unwrap_or(""))
}

#[tauri::command]
pub async fn upload_feedback(state: State<'_, AppState>, note: Option<String>) -> Result<Value, String> {
    let note = note.unwrap_or_default();
    let store_path = {
        let store = state.store.lock();
        create_diagnostic_package(&store, &note)?;
        store.base_dir.clone()
    };
    let store = Store::new(store_path);
    upload_diagnostic_package(&store, &note).await
}

#[tauri::command]
pub async fn open_feedback_email(app: AppHandle, note: Option<String>, attachment_hint: Option<String>) -> Result<Value, String> {
    let mailto = build_mailto(note.as_deref().unwrap_or(""), attachment_hint.as_deref().unwrap_or(""));
    app.opener().open_url(mailto.clone(), None::<&str>).map_err(|e| e.to_string())?;
    Ok(json!({ "ok": true, "email": FEEDBACK_EMAIL, "mailto": mailto }))
}

#[tauri::command]
pub fn get_update_status(app: AppHandle) -> Value {
    json!({
        "state": "idle",
        "currentVersion": app.package_info().version.to_string(),
        "packaged": !cfg!(debug_assertions),
        "message": "Updater endpoints not configured",
    })
}

#[tauri::command]
pub async fn check_for_updates() -> Value {
    json!({ "state": "disabled", "error": "Update feed not configured for Tauri build yet" })
}

#[tauri::command]
pub fn install_update() -> Value {
    json!({ "ok": false, "error": "No update queued" })
}

#[tauri::command]
pub fn reveal_path(app: AppHandle, target_path: String) -> Result<Value, String> {
    app.opener()
        .reveal_item_in_dir(target_path)
        .map_err(|e| e.to_string())?;
    Ok(json!({ "ok": true }))
}

pub fn start_scheduler(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut interval = tokio::time::interval(std::time::Duration::from_secs(30));
        loop {
            interval.tick().await;
            let state = app.state::<AppState>();
            let settings = state.store.lock().get_settings();
            if !settings.get("onboardingComplete").and_then(|v| v.as_bool()).unwrap_or(false) {
                continue;
            }
            if !settings.pointer("/schedule/enabled").and_then(|v| v.as_bool()).unwrap_or(false) {
                continue;
            }
            let now = chrono::Local::now();
            let hhmm = now.format("%H:%M").to_string();
            let key = format!("{}|{hhmm}", now.date_naive());
            let times = settings
                .pointer("/schedule/times")
                .and_then(|v| v.as_array())
                .map(|arr| arr.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect::<Vec<_>>())
                .unwrap_or_default();
            if !times.iter().any(|t| t == &hhmm) {
                continue;
            }
            {
                let mut last = state.last_scheduled_key.lock();
                if *last == key {
                    continue;
                }
                if state.running.load(Ordering::SeqCst) {
                    continue;
                }
                *last = key;
            }
            let _ = do_run(app.clone(), "定时任务").await;
        }
    });
}

pub fn init_app_state(app: &AppHandle) -> Result<AppState, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    let report = migrate_from_electron(&data_dir);
    let logger = Arc::new(AppLogger::init(data_dir.clone()));
    logger.info("app", &format!("migrate: {}", report.message));
    let store = Arc::new(Mutex::new(Store::new(data_dir)));
    let _ = store.lock().get_settings();
    Ok(AppState {
        store,
        logger,
        running: AtomicBool::new(false),
        last_scheduled_key: Mutex::new(String::new()),
        api_handle: Mutex::new(None),
        migrate_message: Mutex::new(if report.migrated || report.secrets_cleared {
            Some(report.message)
        } else {
            None
        }),
    })
}
