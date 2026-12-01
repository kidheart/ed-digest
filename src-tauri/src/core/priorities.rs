use once_cell::sync::Lazy;
use regex::Regex;
use serde_json::{json, Value};

pub const PRIORITIES: [&str; 4] = ["urgent", "important", "normal", "low"];

static LOW_SIGNAL: Lazy<Vec<Regex>> = Lazy::new(|| {
    vec![
        Regex::new(r"(?i)\bwelcome(?:\s+to)?\b").unwrap(),
        Regex::new(r"(?i)\bintroduc(?:e|tion)\b").unwrap(),
        Regex::new(r"(?i)\bsay hello\b").unwrap(),
        Regex::new(r"(?i)\bgetting started\b").unwrap(),
        Regex::new(r"欢迎(来到|加入|参加)?").unwrap(),
        Regex::new(r"自我介绍").unwrap(),
        Regex::new(r"打个招呼").unwrap(),
    ]
});

static URGENT: Lazy<Vec<Regex>> = Lazy::new(|| {
    vec![
        Regex::new(r"(?i)\b(due|deadline|exam|quiz|test)\b.{0,40}\b(today|tomorrow|tonight|hours?)\b").unwrap(),
        Regex::new(r"(?i)\b(cancelled|canceled|rescheduled|changed)\b.{0,50}\b(today|tomorrow|exam|class|deadline)\b").unwrap(),
        Regex::new(r"(今天|明天|今晚|即将).{0,24}(截止|考试|测验|取消|改期|提交)").unwrap(),
        Regex::new(r"(截止|考试|测验|取消|改期|提交).{0,24}(今天|明天|今晚|即将)").unwrap(),
    ]
});

pub fn normalize_priority(value: &str, fallback: &str) -> String {
    if PRIORITIES.contains(&value) {
        value.to_string()
    } else if PRIORITIES.contains(&fallback) {
        fallback.to_string()
    } else {
        "normal".into()
    }
}

pub fn derive_priority(record: &Value) -> String {
    let title = record.get("title").and_then(|v| v.as_str()).unwrap_or("");
    let one_line = record.get("oneLine").and_then(|v| v.as_str()).unwrap_or("");
    let text = record.get("text").and_then(|v| v.as_str()).unwrap_or("");
    let mut haystack = format!("{title}\n{one_line}\n{text}");
    haystack.truncate(3000);

    if URGENT.iter().any(|re| re.is_match(&haystack)) {
        return "urgent".into();
    }
    if LOW_SIGNAL.iter().any(|re| re.is_match(&haystack)) {
        return "low".into();
    }
    let is_pinned = record.get("isPinned").and_then(|v| v.as_bool()).unwrap_or(false);
    let category = record.get("category").and_then(|v| v.as_str()).unwrap_or("");
    if is_pinned || matches!(category, "assessment" | "announcement") {
        return "important".into();
    }
    if matches!(category, "qa" | "resources" | "unresolved") {
        return "normal".into();
    }
    "normal".into()
}

pub fn priority_rank(value: &str) -> usize {
    PRIORITIES
        .iter()
        .position(|p| *p == value)
        .unwrap_or_else(|| PRIORITIES.iter().position(|p| *p == "normal").unwrap_or(2))
}

pub fn record_with_fields(title: &str, one_line: &str, text: &str, category: &str, is_pinned: bool) -> Value {
    json!({
        "title": title,
        "oneLine": one_line,
        "text": text,
        "category": category,
        "isPinned": is_pinned,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ranks_urgent_first() {
        assert!(priority_rank("urgent") < priority_rank("low"));
    }
}
