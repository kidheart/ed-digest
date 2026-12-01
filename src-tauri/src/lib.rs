mod commands;
mod core;
mod diagnostics;
mod digest;
mod ed_client;
mod local_api;
mod logger;
mod migrate;
mod search;
mod store;
mod summarizer;

use commands::{
    ask_knowledge, app_info, check_for_updates, complete_onboarding, export_action_calendar, get_actions,
    get_attention, get_courses, get_digest, get_last_run, get_priority_feed, get_providers, get_settings,
    get_update_status, ignore_thread, init_app_state, install_update, list_digests, mark_feed_viewed,
    open_feedback_email, prepare_feedback, report_renderer_error, restart_local_api, restore_thread,
    reveal_path, run_now, save_settings, scan_courses, search_knowledge, start_scheduler, test_provider,
    toggle_completed_action, update_course_rule, update_notification_policy, update_thread_attention,
    upload_feedback,
};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            let state = init_app_state(app.handle()).expect("init app state");
            app.manage(state);
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                restart_local_api(handle.clone()).await;
                start_scheduler(handle.clone());
                // startup catch-up
                let state = handle.state::<commands::AppState>();
                let settings = state.store.lock().get_settings();
                if settings.get("onboardingComplete").and_then(|v| v.as_bool()).unwrap_or(false)
                    && !settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("").is_empty()
                {
                    let last = state
                        .store
                        .lock()
                        .get_state()
                        .get("lastRun")
                        .and_then(|v| v.as_str())
                        .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                        .map(|d| d.timestamp_millis())
                        .unwrap_or(0);
                    if chrono::Utc::now().timestamp_millis() - last > 12 * 3600 * 1000 {
                        tokio::time::sleep(std::time::Duration::from_secs(5)).await;
                        let _ = commands::run_now(handle.clone()).await;
                    }
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_providers,
            get_courses,
            get_last_run,
            scan_courses,
            test_provider,
            complete_onboarding,
            run_now,
            list_digests,
            get_digest,
            get_priority_feed,
            get_actions,
            get_attention,
            update_thread_attention,
            toggle_completed_action,
            mark_feed_viewed,
            update_course_rule,
            update_notification_policy,
            search_knowledge,
            ask_knowledge,
            export_action_calendar,
            ignore_thread,
            restore_thread,
            app_info,
            prepare_feedback,
            upload_feedback,
            open_feedback_email,
            get_update_status,
            check_for_updates,
            install_update,
            reveal_path,
            report_renderer_error,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
