use crate::core::endpoints::{feedback_upload_url, FEEDBACK_EMAIL};
use crate::store::Store;
use chrono::Utc;
use serde_json::{json, Value};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::PathBuf;
use zip::write::SimpleFileOptions;
use zip::ZipWriter;

fn redact_settings(settings: &Value) -> Value {
    let mut out = settings.clone();
    if let Value::Object(ref mut map) = out {
        map.insert("edToken".into(), json!(if settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("").is_empty() { "" } else { "***" }));
        map.insert("aiApiKey".into(), json!(if settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("").is_empty() { "" } else { "***" }));
        map.insert("localApiToken".into(), json!("***"));
        map.insert("secrets".into(), json!({ "edToken": "", "aiApiKey": "", "localApiToken": "" }));
    }
    out
}

pub fn build_mailto(note: &str, attachment_hint: &str) -> String {
    let subject = url::form_urlencoded::byte_serialize("Ed Digest 反馈".as_bytes()).collect::<String>();
    let body = url::form_urlencoded::byte_serialize(
        format!(
            "问题描述:\n{}\n\n附件提示:\n{}\n",
            note,
            if attachment_hint.is_empty() {
                "(请附上诊断包)"
            } else {
                attachment_hint
            }
        )
        .as_bytes(),
    )
    .collect::<String>();
    format!("mailto:{FEEDBACK_EMAIL}?subject={subject}&body={body}")
}

pub fn create_diagnostic_package(store: &Store, user_note: &str) -> Result<Value, String> {
    let out_dir = store.base_dir.join("diagnostics");
    fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;
    let stamp = Utc::now().format("%Y%m%d-%H%M%S");
    let zip_path = out_dir.join(format!("ed-digest-diagnostic-{stamp}.zip"));
    let file = File::create(&zip_path).map_err(|e| e.to_string())?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    let meta = json!({
        "createdAt": Utc::now().to_rfc3339(),
        "note": user_note,
        "version": env!("CARGO_PKG_VERSION"),
        "settings": redact_settings(&store.get_settings()),
        "lastRun": store.get_last_run(),
    });
    zip.start_file("meta.json", options).map_err(|e| e.to_string())?;
    zip.write_all(serde_json::to_string_pretty(&meta).unwrap_or_default().as_bytes())
        .map_err(|e| e.to_string())?;

    let logs = store.base_dir.join("logs");
    if logs.is_dir() {
        if let Ok(entries) = fs::read_dir(logs) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().and_then(|e| e.to_str()) != Some("log") {
                    continue;
                }
                let name = path.file_name().unwrap().to_string_lossy();
                zip.start_file(format!("logs/{name}"), options).map_err(|e| e.to_string())?;
                let mut buf = Vec::new();
                if File::open(&path).and_then(|mut f| f.read_to_end(&mut buf)).is_ok() {
                    zip.write_all(&buf).map_err(|e| e.to_string())?;
                }
            }
        }
    }
    zip.finish().map_err(|e| e.to_string())?;
    Ok(json!({
        "ok": true,
        "zipPath": zip_path.to_string_lossy(),
        "folderPath": out_dir.to_string_lossy(),
        "email": FEEDBACK_EMAIL,
        "mailto": build_mailto(user_note, &zip_path.to_string_lossy()),
    }))
}

pub async fn upload_diagnostic_package(store: &Store, user_note: &str) -> Result<Value, String> {
    let settings = store.get_settings();
    let url = settings
        .pointer("/feedback/uploadUrl")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(feedback_upload_url);
    if url.is_empty() {
        let packaged = create_diagnostic_package(store, user_note)?;
        return Ok(json!({
            "ok": false,
            "error": "未配置反馈上传地址",
            "email": FEEDBACK_EMAIL,
            "mailto": packaged.get("mailto"),
            "zipPath": packaged.get("zipPath"),
        }));
    }
    let packaged = create_diagnostic_package(store, user_note)?;
    let zip_path = packaged.get("zipPath").and_then(|v| v.as_str()).unwrap_or("");
    let bytes = fs::read(zip_path).map_err(|e| e.to_string())?;
    let part = reqwest::multipart::Part::bytes(bytes)
        .file_name("diagnostic.zip")
        .mime_str("application/zip")
        .map_err(|e| e.to_string())?;
    let form = reqwest::multipart::Form::new()
        .text("note", user_note.to_string())
        .text("version", env!("CARGO_PKG_VERSION"))
        .part("file", part);
    let client = reqwest::Client::new();
    let mut req = client.post(&url).multipart(form);
    if let Some(token) = settings.pointer("/feedback/uploadToken").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
        req = req.bearer_auth(token);
    }
    let res = req.send().await.map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("upload failed {status}: {}", body.chars().take(200).collect::<String>()));
    }
    Ok(json!({
        "ok": true,
        "email": FEEDBACK_EMAIL,
        "zipPath": zip_path,
    }))
}

pub fn write_crash_report(base_dir: &PathBuf, payload: &Value) -> Result<(), String> {
    let dir = base_dir.join("crash-reports");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(format!("crash-{}.json", Utc::now().format("%Y%m%d-%H%M%S")));
    fs::write(path, serde_json::to_string_pretty(payload).unwrap_or_default()).map_err(|e| e.to_string())
}
