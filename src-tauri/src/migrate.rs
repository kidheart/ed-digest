use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MigrateReport {
    pub migrated: bool,
    pub source: Option<String>,
    pub copied_files: Vec<String>,
    pub secrets_cleared: bool,
    pub message: String,
}

fn electron_candidates() -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Some(roaming) = dirs::config_dir() {
        // Windows: %APPDATA%
        out.push(roaming.join("Ed Digest"));
        out.push(roaming.join("ed-digest"));
    }
    if let Some(home) = dirs::home_dir() {
        out.push(home.join("Library/Application Support/Ed Digest"));
        out.push(home.join(".config/Ed Digest"));
    }
    out
}

fn copy_file(src: &Path, dest: &Path, copied: &mut Vec<String>) {
    if !src.is_file() {
        return;
    }
    if let Some(parent) = dest.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if fs::copy(src, dest).is_ok() {
        copied.push(dest.file_name().unwrap_or_default().to_string_lossy().into());
    }
}

pub fn migrate_from_electron(dest: &Path) -> MigrateReport {
    let flag = dest.join(".migrated-from-electron");
    if flag.exists() {
        return MigrateReport {
            migrated: false,
            source: None,
            copied_files: vec![],
            secrets_cleared: false,
            message: "already migrated".into(),
        };
    }
    if dest.join("settings.json").exists() {
        let _ = fs::write(&flag, "skip-existing");
        return MigrateReport {
            migrated: false,
            source: None,
            copied_files: vec![],
            secrets_cleared: false,
            message: "destination already has settings".into(),
        };
    }

    let source = electron_candidates().into_iter().find(|p| p.join("settings.json").is_file());
    let Some(source) = source else {
        let _ = fs::write(&flag, "no-source");
        return MigrateReport {
            migrated: false,
            source: None,
            copied_files: vec![],
            secrets_cleared: false,
            message: "no Electron userData found".into(),
        };
    };

    let _ = fs::create_dir_all(dest);
    let mut copied = Vec::new();

    // settings: strip secrets
    if let Ok(text) = fs::read_to_string(source.join("settings.json")) {
        if let Ok(mut value) = serde_json::from_str::<Value>(&text) {
            if let Value::Object(ref mut map) = value {
                map.insert(
                    "secrets".into(),
                    json!({ "edToken": "", "aiApiKey": "", "localApiToken": "" }),
                );
                map.remove("edToken");
                map.remove("aiApiKey");
                map.remove("localApiToken");
                map.remove("anthropicKey");
            }
            if let Ok(pretty) = serde_json::to_string_pretty(&value) {
                if fs::write(dest.join("settings.json"), pretty).is_ok() {
                    copied.push("settings.json".into());
                }
            }
        }
    }

    for name in ["courses.json", "state.json", "attention.json", "last-run.json"] {
        copy_file(&source.join(name), &dest.join(name), &mut copied);
    }

    let src_digests = source.join("digests");
    let dest_digests = dest.join("digests");
    if src_digests.is_dir() {
        let _ = fs::create_dir_all(&dest_digests);
        if let Ok(entries) = fs::read_dir(src_digests) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().and_then(|e| e.to_str()) == Some("json") {
                    let name = path.file_name().unwrap().to_string_lossy().into_owned();
                    copy_file(&path, &dest_digests.join(&name), &mut copied);
                }
            }
        }
    }

    let _ = fs::write(&flag, format!("from={}", source.display()));
    MigrateReport {
        migrated: !copied.is_empty(),
        source: Some(source.display().to_string()),
        copied_files: copied,
        secrets_cleared: true,
        message: "Migrated Electron data; please re-enter Ed Token and AI API Key.".into(),
    }
}
