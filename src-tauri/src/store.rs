use crate::core::attention::{
    apply_priority_preferences, normalize_attention, sort_attention_items, Attention,
};
use crate::core::priorities::priority_rank;
use crate::core::providers::normalize_ai_config;
use crate::search::{build_search_query, score_document};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use chrono::Utc;
use keyring::Entry;
use rand::RngCore;
use serde_json::{json, Map, Value};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

const KEYRING_SERVICE: &str = "com.eddigest.desktop";

pub struct Store {
    pub base_dir: PathBuf,
    digest_dir: PathBuf,
}

/// Keep digest filenames / ids filesystem-safe and compatible with get_digest validation.
pub fn sanitize_digest_id(id: &str) -> String {
    id.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '-'
            }
        })
        .collect()
}

impl Store {
    pub fn new(base_dir: PathBuf) -> Self {
        let digest_dir = base_dir.join("digests");
        let _ = fs::create_dir_all(&base_dir);
        let _ = fs::create_dir_all(&digest_dir);
        let store = Self { base_dir, digest_dir };
        let repaired = store.repair_digest_ids();
        if repaired > 0 {
            log::info!("repaired {repaired} digest id(s) with unsafe characters");
        }
        store
    }

    /// Rename digests whose ids still contain `+` (from chrono `+00:00`) so get_digest / knowledge search can load them.
    pub fn repair_digest_ids(&self) -> usize {
        let Ok(entries) = fs::read_dir(&self.digest_dir) else {
            return 0;
        };
        let mut fixed = 0;
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            let Some(stem) = path.file_stem().and_then(|s| s.to_str().map(|s| s.to_string())) else {
                continue;
            };
            let Ok(text) = fs::read_to_string(&path) else {
                continue;
            };
            let Ok(mut value) = serde_json::from_str::<Value>(&text) else {
                continue;
            };
            let old_id = value
                .get("id")
                .and_then(|v| v.as_str())
                .unwrap_or(stem.as_str())
                .to_string();
            let new_id = sanitize_digest_id(&old_id);
            let new_stem = sanitize_digest_id(&stem);
            if new_id == old_id && new_stem == stem {
                continue;
            }
            if let Value::Object(ref mut map) = value {
                map.insert("id".into(), json!(new_id));
            }
            let dest = self.digest_dir.join(format!("{new_stem}.json"));
            let Ok(pretty) = serde_json::to_string_pretty(&value) else {
                continue;
            };
            if dest != path {
                if dest.exists() {
                    // Prefer keeping the already-sanitized file; drop the unsafe duplicate.
                    let _ = fs::remove_file(&path);
                    fixed += 1;
                    continue;
                }
                if fs::write(&dest, &pretty).is_ok() {
                    let _ = fs::remove_file(&path);
                    fixed += 1;
                }
            } else if fs::write(&path, pretty).is_ok() {
                fixed += 1;
            }
        }
        fixed
    }

    fn read_json(&self, file: &str, fallback: Value) -> Value {
        let path = self.base_dir.join(file);
        match fs::read_to_string(path) {
            Ok(text) => serde_json::from_str(&text).unwrap_or(fallback),
            Err(_) => fallback,
        }
    }

    fn write_json(&self, file: &str, data: &Value) -> Result<(), String> {
        let target = self.base_dir.join(file);
        let temp = self.base_dir.join(format!("{file}.tmp"));
        let text = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
        fs::write(&temp, text).map_err(|e| e.to_string())?;
        fs::rename(&temp, &target).map_err(|e| e.to_string())?;
        Ok(())
    }

    fn secret_get(account: &str) -> String {
        Entry::new(KEYRING_SERVICE, account)
            .ok()
            .and_then(|e| e.get_password().ok())
            .unwrap_or_default()
    }

    fn secret_set(account: &str, value: &str) {
        if let Ok(entry) = Entry::new(KEYRING_SERVICE, account) {
            if value.is_empty() {
                let _ = entry.delete_credential();
            } else {
                let _ = entry.set_password(value);
            }
        }
    }

    fn new_api_token() -> String {
        let mut bytes = [0u8; 24];
        rand::thread_rng().fill_bytes(&mut bytes);
        URL_SAFE_NO_PAD.encode(bytes)
    }

    fn defaults() -> Value {
        json!({
            "schemaVersion": 2,
            "onboardingComplete": false,
            "interfaceLanguage": "zh-CN",
            "summaryLanguage": "zh-CN",
            "edRegion": "au",
            "selectedCourseIds": [],
            "selectedCourses": [],
            "ignoredThreads": [],
            "initialSyncMode": "fromNow",
            "schedule": { "enabled": true, "times": ["08:00", "20:00"] },
            "ai": normalize_ai_config(&json!({ "providerId": "deepseek" })),
            "localApi": { "enabled": true, "port": 47831, "allowLan": false },
            "privacy": { "crashReports": false },
            "update": { "autoCheck": true, "autoDownload": true, "feedUrl": "" },
            "feedback": { "uploadUrl": "", "uploadToken": "" },
        })
    }

    pub fn get_settings(&self) -> Value {
        let stored = self.read_json("settings.json", Value::Null);
        if stored.is_null() {
            let mut initial = Self::defaults();
            if let Value::Object(ref mut map) = initial {
                map.insert("edToken".into(), json!(""));
                map.insert("aiApiKey".into(), json!(""));
                map.insert("localApiToken".into(), json!(Self::new_api_token()));
            }
            let _ = self.save_settings(&initial);
            return initial;
        }

        let schema = stored.get("schemaVersion").and_then(|v| v.as_u64()).unwrap_or(0);
        if schema != 2 {
            // Legacy: keep non-secret prefs best-effort
            let mut migrated = Self::defaults();
            if let Value::Object(ref mut map) = migrated {
                if let Some(r) = stored.get("edRegion") {
                    map.insert("edRegion".into(), r.clone());
                }
                if let Some(ids) = stored.get("courseIds").or_else(|| stored.get("selectedCourseIds")) {
                    map.insert("selectedCourseIds".into(), ids.clone());
                }
                map.insert("edToken".into(), json!(""));
                map.insert("aiApiKey".into(), json!(""));
                map.insert("localApiToken".into(), json!(Self::new_api_token()));
            }
            let _ = self.save_settings(&migrated);
            return migrated;
        }

        let mut settings = Self::defaults();
        if let (Value::Object(ref mut dest), Value::Object(src)) = (&mut settings, &stored) {
            for (k, v) in src {
                if k != "secrets" {
                    dest.insert(k.clone(), v.clone());
                }
            }
            dest.insert("schedule".into(), merge_obj(Self::defaults()["schedule"].clone(), stored.get("schedule").cloned()));
            let mut ai = merge_obj(Self::defaults()["ai"].clone(), stored.get("ai").cloned());
            let ai_api_key = Self::secret_get("aiApiKey");
            if ai_api_key.is_empty()
                && ai.get("providerId").and_then(|v| v.as_str()) == Some("deepseek")
                && ai.get("model").and_then(|v| v.as_str()).unwrap_or("").starts_with("claude-")
            {
                ai = normalize_ai_config(&json!({ "providerId": "deepseek" }));
            }
            if ai.get("providerId").and_then(|v| v.as_str()) == Some("deepseek") {
                let model = ai.get("model").and_then(|v| v.as_str()).unwrap_or("");
                if matches!(model, "deepseek-v4-flash" | "deepseek-chat" | "deepseek-reasoner") {
                    ai = normalize_ai_config(&json!({ "providerId": "deepseek" }));
                }
            }
            dest.insert("ai".into(), ai);
            dest.insert("localApi".into(), merge_obj(Self::defaults()["localApi"].clone(), stored.get("localApi").cloned()));
            dest.insert("privacy".into(), merge_obj(Self::defaults()["privacy"].clone(), stored.get("privacy").cloned()));
            dest.insert("update".into(), merge_obj(Self::defaults()["update"].clone(), stored.get("update").cloned()));
            dest.insert("feedback".into(), merge_obj(Self::defaults()["feedback"].clone(), stored.get("feedback").cloned()));

            let mut ed_token = Self::secret_get("edToken");
            let mut local_token = Self::secret_get("localApiToken");
            // Prefer plaintext fields if present (dev / migrated)
            if let Some(t) = stored.get("edToken").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                ed_token = t.to_string();
            }
            if let Some(t) = stored.get("aiApiKey").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                dest.insert("aiApiKey".into(), json!(t));
            } else {
                dest.insert("aiApiKey".into(), json!(ai_api_key));
            }
            if let Some(t) = stored.get("localApiToken").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                local_token = t.to_string();
            }
            if local_token.is_empty() {
                local_token = Self::new_api_token();
            }
            dest.insert("edToken".into(), json!(ed_token));
            dest.insert("localApiToken".into(), json!(local_token));
        }
        settings
    }

    pub fn save_settings(&self, settings: &Value) -> Result<(), String> {
        let ed_token = settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("");
        let ai_api_key = settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("");
        let local_api_token = settings
            .get("localApiToken")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .unwrap_or_else(Self::new_api_token);

        Self::secret_set("edToken", ed_token);
        Self::secret_set("aiApiKey", ai_api_key);
        Self::secret_set("localApiToken", &local_api_token);

        let mut public = settings.clone();
        if let Value::Object(ref mut map) = public {
            map.remove("edToken");
            map.remove("aiApiKey");
            map.remove("localApiToken");
            map.remove("secrets");
            map.insert("schemaVersion".into(), json!(2));
            // Keep empty secrets object for schema familiarity
            map.insert("secrets".into(), json!({ "edToken": "", "aiApiKey": "", "localApiToken": "" }));
        }
        self.write_json("settings.json", &public)
    }

    pub fn get_courses(&self) -> Value {
        self.read_json("courses.json", json!([]))
    }

    pub fn save_courses(&self, courses: &Value) -> Result<(), String> {
        self.write_json("courses.json", courses)
    }

    pub fn get_state(&self) -> Value {
        self.read_json("state.json", json!({ "threads": {}, "lastRun": null }))
    }

    pub fn save_state(&self, state: &Value) -> Result<(), String> {
        self.write_json("state.json", state)
    }

    pub fn get_attention(&self) -> Attention {
        let raw = self.read_json("attention.json", Value::Null);
        normalize_attention(if raw.is_null() { None } else { Some(raw) })
    }

    pub fn save_attention(&self, attention: &Attention) -> Result<(), String> {
        let value = serde_json::to_value(attention).map_err(|e| e.to_string())?;
        self.write_json("attention.json", &value)
    }

    pub fn update_thread_attention(&self, key: &str, patch: &Value) -> Result<Value, String> {
        if !key.contains(':') || key.starts_with(':') {
            return Err("无效的帖子标识".into());
        }
        let mut attention = self.get_attention();
        let previous = attention.threads.get(key).cloned().unwrap_or(json!({}));
        let mut next = previous;
        if let (Value::Object(ref mut dest), Value::Object(src)) = (&mut next, patch) {
            for (k, v) in src {
                if matches!(k.as_str(), "readAt" | "snoozedUntil" | "priorityOverride" | "notifyMode")
                    && (v.is_null() || v.as_str() == Some(""))
                {
                    dest.remove(k);
                } else {
                    dest.insert(k.clone(), v.clone());
                }
            }
            dest.insert("updatedAt".into(), json!(Utc::now().to_rfc3339()));
        }
        attention.threads.insert(key.to_string(), next.clone());
        self.save_attention(&attention)?;
        Ok(next)
    }

    pub fn toggle_completed_action(&self, key: &str, action_id: &str) -> Result<Value, String> {
        if action_id.is_empty() {
            return Err("无效的行动项标识".into());
        }
        let mut attention = self.get_attention();
        let previous = attention.threads.get(key).cloned().unwrap_or(json!({}));
        let mut completed: HashSet<String> = previous
            .get("completedActions")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect())
            .unwrap_or_default();
        if completed.contains(action_id) {
            completed.remove(action_id);
        } else {
            completed.insert(action_id.to_string());
        }
        let mut next = previous;
        if let Value::Object(ref mut map) = next {
            map.insert("completedActions".into(), json!(completed.into_iter().collect::<Vec<_>>()));
            map.insert("updatedAt".into(), json!(Utc::now().to_rfc3339()));
        }
        attention.threads.insert(key.to_string(), next.clone());
        self.save_attention(&attention)?;
        Ok(next)
    }

    pub fn mark_feed_viewed(&self, keys: &[String]) -> Result<Attention, String> {
        let mut attention = self.get_attention();
        let now = Utc::now().to_rfc3339();
        attention.last_viewed_at = Some(now.clone());
        for key in keys {
            let mut entry = attention.threads.get(key).cloned().unwrap_or(json!({}));
            if let Value::Object(ref mut map) = entry {
                map.insert("readAt".into(), json!(now.clone()));
                map.insert("updatedAt".into(), json!(now.clone()));
            }
            attention.threads.insert(key.clone(), entry);
        }
        self.save_attention(&attention)?;
        Ok(attention)
    }

    pub fn update_course_rule(&self, course_id: &str, rule: &Value) -> Result<Value, String> {
        let mut attention = self.get_attention();
        let key = course_id.to_string();
        let mut next = attention.course_rules.get(&key).cloned().unwrap_or(json!({}));
        if let (Value::Object(ref mut dest), Value::Object(src)) = (&mut next, rule) {
            for (k, v) in src {
                dest.insert(k.clone(), v.clone());
            }
            dest.insert("updatedAt".into(), json!(Utc::now().to_rfc3339()));
        }
        attention.course_rules.insert(key, next.clone());
        self.save_attention(&attention)?;
        Ok(next)
    }

    pub fn update_notification_policy(&self, policy: &Value) -> Result<Value, String> {
        let mut attention = self.get_attention();
        if let Ok(p) = serde_json::from_value(policy.clone()) {
            attention.notification_policy = p;
        }
        self.save_attention(&attention)?;
        Ok(serde_json::to_value(&attention.notification_policy).unwrap_or(json!({})))
    }

    pub fn save_digests(&self, digests: &[Value]) -> Result<(), String> {
        for digest in digests {
            let id = digest.get("id").and_then(|v| v.as_str()).ok_or("digest missing id")?;
            let path = self.digest_dir.join(format!("{id}.json"));
            let text = serde_json::to_string_pretty(digest).map_err(|e| e.to_string())?;
            fs::write(path, text).map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn save_run(&self, run: &Value) -> Result<(), String> {
        self.write_json("last-run.json", run)
    }

    pub fn get_last_run(&self) -> Value {
        self.read_json("last-run.json", Value::Null)
    }

    pub fn selected_course_ids(&self) -> HashSet<String> {
        self.get_settings()
            .get("selectedCourseIds")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .map(|v| match v {
                        Value::String(s) => s.clone(),
                        other => other.to_string(),
                    })
                    .collect()
            })
            .unwrap_or_default()
    }

    pub fn list_digests(&self, course_id: Option<&str>) -> Vec<Value> {
        let tracked = self.selected_course_ids();
        if let Some(cid) = course_id {
            if !tracked.contains(cid) {
                return vec![];
            }
        }
        let Ok(entries) = fs::read_dir(&self.digest_dir) else {
            return vec![];
        };
        let mut items = Vec::new();
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            let Ok(text) = fs::read_to_string(&path) else { continue };
            let Ok(digest) = serde_json::from_str::<Value>(&text) else { continue };
            let dig_course = digest
                .get("courseId")
                .map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                })
                .unwrap_or_else(|| "legacy".into());
            if let Some(cid) = course_id {
                if dig_course != cid {
                    continue;
                }
            } else if !tracked.contains(&dig_course) {
                continue;
            }
            items.push(json!({
                "id": digest.get("id"),
                "courseId": dig_course,
                "courseCode": digest.get("courseCode").unwrap_or(&json!("")),
                "courseName": digest.get("courseName").or_else(|| digest.get("title")).unwrap_or(&json!("历史汇总")),
                "createdAt": digest.get("createdAt"),
                "title": digest.get("title"),
                "updatedThreads": digest.get("updatedThreads").or_else(|| digest.pointer("/stats/updatedThreads")).unwrap_or(&json!(0)),
                "mode": digest.get("mode").unwrap_or(&json!("summary")),
            }));
        }
        items.sort_by(|a, b| {
            let ac = a.get("createdAt").and_then(|v| v.as_str()).unwrap_or("");
            let bc = b.get("createdAt").and_then(|v| v.as_str()).unwrap_or("");
            bc.cmp(ac)
        });
        items
    }

    pub fn get_digest(&self, id: &str) -> Option<Value> {
        let safe = sanitize_digest_id(id);
        if safe.is_empty()
            || !safe
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        {
            return None;
        }
        // Try sanitized name first, then the raw id (pre-repair files with '+').
        for candidate in [safe.as_str(), id].into_iter().filter(|s| !s.is_empty()) {
            let path = self.digest_dir.join(format!("{candidate}.json"));
            if let Ok(text) = fs::read_to_string(&path) {
                if let Ok(value) = serde_json::from_str::<Value>(&text) {
                    return Some(value);
                }
            }
        }
        None
    }

    pub fn list_priority_feed(&self, hours: f64) -> Value {
        let safe_hours = hours.clamp(1.0, 168.0);
        let cutoff = Utc::now().timestamp_millis() as f64 - safe_hours * 3600.0 * 1000.0;
        let ignored: HashSet<String> = self
            .get_settings()
            .get("ignoredThreads")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|i| i.get("key").and_then(|v| v.as_str()).map(|s| s.to_string()))
                    .collect()
            })
            .unwrap_or_default();
        let attention = self.get_attention();
        let mut deduped: Map<String, Value> = Map::new();
        let recent: Vec<Value> = self
            .list_digests(None)
            .into_iter()
            .filter(|item| {
                item.get("createdAt")
                    .and_then(|v| v.as_str())
                    .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                    .map(|d| d.timestamp_millis() as f64 >= cutoff)
                    .unwrap_or(false)
            })
            .collect();
        for metadata in recent.into_iter().rev() {
            let Some(id) = metadata.get("id").and_then(|v| v.as_str()) else { continue };
            let Some(digest) = self.get_digest(id) else { continue };
            let Some(threads) = digest.get("threadSummaries").and_then(|v| v.as_array()) else { continue };
            let course_id = digest
                .get("courseId")
                .map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                })
                .unwrap_or_default();
            for thread in threads {
                let tid = thread.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                if tid.is_empty() {
                    continue;
                }
                let key = format!("{course_id}:{tid}");
                if ignored.contains(&key) {
                    continue;
                }
                let enriched = apply_priority_preferences(thread, &course_id, &attention);
                if enriched
                    .pointer("/attention/isSnoozed")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false)
                {
                    continue;
                }
                deduped.insert(
                    key.clone(),
                    json!({
                        "key": key,
                        "courseId": course_id,
                        "courseCode": digest.get("courseCode").unwrap_or(&json!("")),
                        "courseName": digest.get("courseName").or_else(|| digest.get("title")).unwrap_or(&json!("")),
                        "digestId": digest.get("id"),
                        "createdAt": digest.get("createdAt"),
                        "thread": enriched,
                    }),
                );
            }
        }
        let items = sort_attention_items(deduped.into_values().collect());
        json!({
            "generatedAt": Utc::now().to_rfc3339(),
            "hours": safe_hours,
            "lastViewedAt": attention.last_viewed_at,
            "items": items,
        })
    }

    pub fn search_knowledge(&self, query: &str, course_id: Option<&str>, limit: usize) -> Vec<Value> {
        let parsed = build_search_query(query);
        let concepts = parsed.get("concepts").and_then(|v| v.as_array()).cloned().unwrap_or_default();
        if concepts.is_empty() {
            return vec![];
        }
        let attention = self.get_attention();
        let mut latest: Map<String, Value> = Map::new();
        for metadata in self.list_digests(course_id) {
            let Some(id) = metadata.get("id").and_then(|v| v.as_str()) else { continue };
            let Some(digest) = self.get_digest(id) else { continue };
            // Listing digests are update checklists without AI fields — they must not
            // shadow richer summary digests in the knowledge index.
            if digest.get("mode").and_then(|v| v.as_str()) == Some("listing") {
                continue;
            }
            for thread in digest.get("threadSummaries").and_then(|v| v.as_array()).cloned().unwrap_or_default() {
                let tid = thread.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                let course = digest.get("courseId").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                let key = format!("{course}:{tid}");
                if tid.is_empty() || latest.contains_key(&key) {
                    continue;
                }
                latest.insert(key, json!({ "digest": digest, "thread": thread }));
            }
        }
        let mut results = Vec::new();
        for entry in latest.values() {
            let digest = &entry["digest"];
            let thread = &entry["thread"];
            let Some(mut relevance) = score_document(thread, &parsed) else { continue };
            let course_id = digest.get("courseId").cloned().unwrap_or(json!(""));
            let cid = match &course_id {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            };
            if let Value::Object(ref mut map) = relevance {
                map.insert("digestId".into(), digest.get("id").cloned().unwrap_or(Value::Null));
                map.insert("createdAt".into(), digest.get("createdAt").cloned().unwrap_or(Value::Null));
                map.insert("courseId".into(), course_id);
                map.insert("courseCode".into(), digest.get("courseCode").cloned().unwrap_or(json!("")));
                map.insert("courseName".into(), digest.get("courseName").or_else(|| digest.get("title")).cloned().unwrap_or(json!("")));
                map.insert("thread".into(), apply_priority_preferences(thread, &cid, &attention));
            }
            results.push(relevance);
        }
        results.sort_by(|a, b| {
            let as_ = a.get("score").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let bs = b.get("score").and_then(|v| v.as_f64()).unwrap_or(0.0);
            bs.partial_cmp(&as_)
                .unwrap()
                .then_with(|| {
                    let ac = a.get("createdAt").and_then(|v| v.as_str()).unwrap_or("");
                    let bc = b.get("createdAt").and_then(|v| v.as_str()).unwrap_or("");
                    bc.cmp(ac)
                })
        });
        let lim = limit.clamp(1, 100);
        results.truncate(lim);
        results
    }

    pub fn list_actions(&self) -> Vec<Value> {
        let attention = self.get_attention();
        let mut latest: Map<String, Value> = Map::new();
        for metadata in self.list_digests(None) {
            let Some(id) = metadata.get("id").and_then(|v| v.as_str()) else { continue };
            let Some(digest) = self.get_digest(id) else { continue };
            for thread in digest.get("threadSummaries").and_then(|v| v.as_array()).cloned().unwrap_or_default() {
                let tid = thread.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                let course = digest.get("courseId").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                let key = format!("{course}:{tid}");
                if latest.contains_key(&key) {
                    continue;
                }
                latest.insert(
                    key,
                    json!({
                        "digest": digest,
                        "thread": apply_priority_preferences(&thread, &course, &attention)
                    }),
                );
            }
        }
        let action_re = regex::Regex::new(r"(?i)(必须|需要|请|截止|提交|登录|启用|\bmust\b|\bneed\b|\bsubmit\b|\bdeadline\b)").unwrap();
        let mut actions = Vec::new();
        for (key, entry) in latest {
            let digest = &entry["digest"];
            let thread = &entry["thread"];
            let completed: HashSet<String> = thread
                .pointer("/attention/completedActions")
                .and_then(|v| v.as_array())
                .map(|arr| arr.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect())
                .unwrap_or_default();
            let explicit = thread.get("actions").and_then(|v| v.as_array()).cloned().unwrap_or_default();
            let category = thread.get("category").and_then(|v| v.as_str()).unwrap_or("");
            let hay = format!(
                "{} {}",
                thread.get("title").and_then(|v| v.as_str()).unwrap_or(""),
                thread.get("oneLine").and_then(|v| v.as_str()).unwrap_or("")
            );
            let inferred = if explicit.is_empty()
                && matches!(category, "assessment" | "announcement")
                && action_re.is_match(&hay)
            {
                vec![json!({
                    "id": format!("legacy-{}", thread.get("number").unwrap_or(&json!(""))),
                    "title": thread.get("oneLine"),
                    "dueAt": "",
                    "kind": if category == "assessment" { "assessment" } else { "follow-up" },
                    "details": "根据旧版摘要推断；请打开原帖确认后再执行。",
                    "inferred": true,
                })]
            } else {
                vec![]
            };
            let list = if explicit.is_empty() { inferred } else { explicit };
            for action in list {
                let id = action.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                let mut out = action;
                if let Value::Object(ref mut map) = out {
                    map.insert("key".into(), json!(key));
                    map.insert("completed".into(), json!(completed.contains(&id)));
                    map.insert("courseId".into(), digest.get("courseId").cloned().unwrap_or(json!("")));
                    map.insert("courseCode".into(), digest.get("courseCode").cloned().unwrap_or(json!("")));
                    map.insert("courseName".into(), digest.get("courseName").or_else(|| digest.get("title")).cloned().unwrap_or(json!("")));
                    map.insert("threadId".into(), thread.get("id").cloned().unwrap_or(json!("")));
                    map.insert("threadNumber".into(), thread.get("number").cloned().unwrap_or(json!(null)));
                    map.insert("threadTitle".into(), thread.get("title").cloned().unwrap_or(json!("")));
                    map.insert("sourceUrl".into(), thread.get("sourceUrl").cloned().unwrap_or(json!("")));
                    map.insert("priority".into(), thread.get("priority").cloned().unwrap_or(json!("normal")));
                }
                actions.push(out);
            }
        }
        actions.sort_by(|a, b| {
            let ac = a.get("completed").and_then(|v| v.as_bool()).unwrap_or(false) as u8;
            let bc = b.get("completed").and_then(|v| v.as_bool()).unwrap_or(false) as u8;
            ac.cmp(&bc).then_with(|| {
                let ad = a.get("dueAt").and_then(|v| v.as_str()).unwrap_or("");
                let bd = b.get("dueAt").and_then(|v| v.as_str()).unwrap_or("");
                let at = if ad.is_empty() {
                    i64::MAX
                } else {
                    chrono::DateTime::parse_from_rfc3339(ad)
                        .map(|d| d.timestamp_millis())
                        .unwrap_or(i64::MAX)
                };
                let bt = if bd.is_empty() {
                    i64::MAX
                } else {
                    chrono::DateTime::parse_from_rfc3339(bd)
                        .map(|d| d.timestamp_millis())
                        .unwrap_or(i64::MAX)
                };
                at.cmp(&bt)
            }).then_with(|| {
                let ap = a.get("priority").and_then(|v| v.as_str()).unwrap_or("normal");
                let bp = b.get("priority").and_then(|v| v.as_str()).unwrap_or("normal");
                priority_rank(ap).cmp(&priority_rank(bp))
            })
        });
        actions
    }

    pub fn ignore_thread(&self, thread: &Value) -> Result<Value, String> {
        let mut settings = self.get_settings();
        let course_id = thread.get("courseId").map(|v| match v {
            Value::String(s) => s.clone(),
            other => other.to_string(),
        }).unwrap_or_default();
        let thread_id = thread
            .get("threadId")
            .or_else(|| thread.get("id"))
            .map(|v| match v {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            })
            .unwrap_or_default();
        if course_id.is_empty() || thread_id.is_empty() {
            return Err("无法识别要忽略的帖子".into());
        }
        let key = format!("{course_id}:{thread_id}");
        let mut existing: Vec<Value> = settings
            .get("ignoredThreads")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default()
            .into_iter()
            .filter(|item| item.get("key").and_then(|v| v.as_str()) != Some(&key))
            .collect();
        existing.push(json!({
            "key": key,
            "courseId": course_id,
            "threadId": thread_id,
            "number": thread.get("number").unwrap_or(&json!("")),
            "title": thread.get("title").and_then(|v| v.as_str()).unwrap_or(""),
            "courseCode": thread.get("courseCode").and_then(|v| v.as_str()).unwrap_or(""),
            "courseName": thread.get("courseName").and_then(|v| v.as_str()).unwrap_or(""),
            "ignoredAt": Utc::now().to_rfc3339(),
        }));
        if let Value::Object(ref mut map) = settings {
            map.insert("ignoredThreads".into(), json!(existing));
        }
        self.save_settings(&settings)?;
        Ok(settings.get("ignoredThreads").cloned().unwrap_or(json!([])))
    }

    pub fn restore_thread(&self, key: &str) -> Result<Value, String> {
        let mut settings = self.get_settings();
        let existing: Vec<Value> = settings
            .get("ignoredThreads")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default()
            .into_iter()
            .filter(|item| item.get("key").and_then(|v| v.as_str()) != Some(key))
            .collect();
        if let Value::Object(ref mut map) = settings {
            map.insert("ignoredThreads".into(), json!(existing));
        }
        self.save_settings(&settings)?;
        Ok(settings.get("ignoredThreads").cloned().unwrap_or(json!([])))
    }

    pub fn digest_dir(&self) -> &Path {
        &self.digest_dir
    }
}

fn merge_obj(base: Value, overlay: Option<Value>) -> Value {
    let mut out = base;
    if let (Value::Object(ref mut dest), Some(Value::Object(src))) = (&mut out, overlay) {
        for (k, v) in src {
            dest.insert(k, v);
        }
    }
    out
}

#[cfg(test)]
mod digest_id_tests {
    use super::{sanitize_digest_id, Store};
    use serde_json::json;
    use std::fs;

    #[test]
    fn sanitize_replaces_rfc3339_plus_offset() {
        let raw = "2026-07-31T08-21-03-873554300+00-00-course-38484";
        assert_eq!(
            sanitize_digest_id(raw),
            "2026-07-31T08-21-03-873554300-00-00-course-38484"
        );
    }

    #[test]
    fn repair_makes_plus_ids_readable() {
        let dir = std::env::temp_dir().join(format!("ed-digest-id-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("digests")).unwrap();
        let bad_id = "2026-07-31T08-21-03-873+00-00-course-1";
        let path = dir.join("digests").join(format!("{bad_id}.json"));
        fs::write(
            &path,
            serde_json::to_string_pretty(&json!({
                "id": bad_id,
                "courseId": 1,
                "createdAt": "2026-07-31T08:21:03.873+00:00",
                "threadSummaries": [{ "id": 9, "title": "Assignment due", "oneLine": "作业截止" }]
            }))
            .unwrap(),
        )
        .unwrap();

        let store = Store::new(dir.clone());
        let mut settings = store.get_settings();
        if let serde_json::Value::Object(ref mut map) = settings {
            map.insert("selectedCourseIds".into(), json!(["1"]));
            map.insert("onboardingComplete".into(), json!(true));
        }
        store.save_settings(&settings).unwrap();

        let safe = sanitize_digest_id(bad_id);
        assert!(store.get_digest(&safe).is_some(), "sanitized id should load");
        assert!(store.get_digest(bad_id).is_some(), "legacy plus id should still resolve");
        let hits = store.search_knowledge("作业", Some("1"), 5);
        assert!(!hits.is_empty(), "knowledge search should see repaired digest");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn english_assignment_hits_real_data() {
        let dir = std::path::PathBuf::from(std::env::var("APPDATA").unwrap()).join("com.eddigest.desktop");
        if !dir.exists() {
            return;
        }
        let store = Store::new(dir);
        let parsed = crate::search::build_search_query("assignment");
        eprintln!("parsed={}", serde_json::to_string_pretty(&parsed).unwrap());
        let digest = store
            .get_digest("2026-07-31T05-42-38-417Z-course-37943")
            .expect("known digest");
        let thread = digest
            .get("threadSummaries")
            .and_then(|v| v.as_array())
            .unwrap()
            .iter()
            .find(|t| {
                t.get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_lowercase()
                    .contains("assignment")
            })
            .cloned()
            .expect("assignment thread");
        let scored = crate::search::score_document(&thread, &parsed);
        eprintln!("scored={scored:?}");
        let results = store.search_knowledge("assignment", None, 5);
        eprintln!("results={}", results.len());
        assert!(scored.is_some(), "score_document should match assignment thread");
        assert!(!results.is_empty(), "assignment should hit summary digests");
    }
}
