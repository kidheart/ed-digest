use crate::core::priorities::{derive_priority, normalize_priority, priority_rank};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationPolicy {
    pub urgent: bool,
    pub important: bool,
}

impl Default for NotificationPolicy {
    fn default() -> Self {
        Self {
            urgent: true,
            important: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Attention {
    pub schema_version: u32,
    pub last_viewed_at: Option<String>,
    pub threads: Map<String, Value>,
    pub course_rules: Map<String, Value>,
    pub notification_policy: NotificationPolicy,
}

impl Default for Attention {
    fn default() -> Self {
        Self {
            schema_version: 1,
            last_viewed_at: None,
            threads: Map::new(),
            course_rules: Map::new(),
            notification_policy: NotificationPolicy::default(),
        }
    }
}

pub fn normalize_attention(value: Option<Value>) -> Attention {
    let Some(value) = value else {
        return Attention::default();
    };
    let mut base = Attention::default();
    if let Some(v) = value.get("schemaVersion").and_then(|v| v.as_u64()) {
        base.schema_version = v as u32;
    }
    base.last_viewed_at = value
        .get("lastViewedAt")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    if let Some(Value::Object(map)) = value.get("threads") {
        base.threads = map.clone();
    }
    if let Some(Value::Object(map)) = value.get("courseRules") {
        base.course_rules = map.clone();
    }
    if let Some(policy) = value.get("notificationPolicy") {
        if let Ok(p) = serde_json::from_value::<NotificationPolicy>(policy.clone()) {
            base.notification_policy = p;
        }
    }
    base
}

pub fn apply_priority_preferences(thread: &Value, course_id: &str, attention: &Attention) -> Value {
    let tid = thread
        .get("id")
        .map(|v| match v {
            Value::String(s) => s.clone(),
            other => other.to_string(),
        })
        .unwrap_or_default();
    let key = format!("{course_id}:{tid}");

    let state = attention.threads.get(&key).cloned().unwrap_or(json!({}));
    let course_rule = attention
        .course_rules
        .get(&course_id.to_string())
        .cloned()
        .unwrap_or(json!({}));

    let mut priority = normalize_priority(
        thread.get("priority").and_then(|v| v.as_str()).unwrap_or(""),
        &derive_priority(thread),
    );

    if let Some(cat) = thread.get("category").and_then(|v| v.as_str()) {
        if let Some(ovr) = course_rule
            .pointer(&format!("/categoryPriorities/{cat}"))
            .and_then(|v| v.as_str())
        {
            priority = normalize_priority(ovr, &priority);
        }
    }

    let text = format!(
        "{}\n{}",
        thread.get("title").and_then(|v| v.as_str()).unwrap_or(""),
        thread.get("oneLine").and_then(|v| v.as_str()).unwrap_or("")
    )
    .to_lowercase();

    if let Some(Value::Array(rules)) = course_rule.get("keywordRules") {
        for rule in rules {
            if let Some(kw) = rule.get("keyword").and_then(|v| v.as_str()) {
                if !kw.is_empty() && text.contains(&kw.to_lowercase()) {
                    if let Some(p) = rule.get("priority").and_then(|v| v.as_str()) {
                        priority = normalize_priority(p, &priority);
                    }
                }
            }
        }
    }

    if let Some(ovr) = state.get("priorityOverride").and_then(|v| v.as_str()) {
        if !ovr.is_empty() {
            priority = normalize_priority(ovr, &priority);
        }
    }

    let now = Utc::now();
    let snoozed_until = state
        .get("snoozedUntil")
        .and_then(|v| v.as_str())
        .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        .map(|d| d.with_timezone(&Utc));
    let is_snoozed = snoozed_until.map(|d| d > now).unwrap_or(false);
    let is_read = state.get("readAt").and_then(|v| v.as_str()).is_some();
    let is_bookmarked = state.get("bookmarked").and_then(|v| v.as_bool()).unwrap_or(false);

    let mut attention_obj = state.clone();
    if let Value::Object(ref mut amap) = attention_obj {
        amap.insert("isRead".into(), json!(is_read));
        amap.insert("isBookmarked".into(), json!(is_bookmarked));
        amap.insert("isSnoozed".into(), json!(is_snoozed));
    }

    let mut out = thread.clone();
    if let Value::Object(ref mut map) = out {
        map.insert("priority".into(), json!(priority));
        map.insert("attention".into(), attention_obj);
    }
    out
}

pub fn sort_attention_items(mut items: Vec<Value>) -> Vec<Value> {
    items.sort_by(|a, b| {
        let a_thread = a.get("thread").unwrap_or(a);
        let b_thread = b.get("thread").unwrap_or(b);
        let a_read = a_thread
            .pointer("/attention/isRead")
            .and_then(|v| v.as_bool())
            .unwrap_or(false) as u8;
        let b_read = b_thread
            .pointer("/attention/isRead")
            .and_then(|v| v.as_bool())
            .unwrap_or(false) as u8;
        a_read
            .cmp(&b_read)
            .then_with(|| {
                let ap = a_thread.get("priority").and_then(|v| v.as_str()).unwrap_or("normal");
                let bp = b_thread.get("priority").and_then(|v| v.as_str()).unwrap_or("normal");
                priority_rank(ap).cmp(&priority_rank(bp))
            })
            .then_with(|| {
                let ac = a.get("createdAt").and_then(|v| v.as_str()).unwrap_or("");
                let bc = b.get("createdAt").and_then(|v| v.as_str()).unwrap_or("");
                bc.cmp(ac)
            })
    });
    items
}
