use chrono::{Duration, Utc};
use serde_json::Value;

fn escape_ics(value: &str) -> String {
    value
        .replace('\\', "\\\\")
        .replace('\r', "")
        .replace('\n', "\\n")
        .replace(',', "\\,")
        .replace(';', "\\;")
}

fn format_utc(dt: chrono::DateTime<Utc>) -> String {
    dt.format("%Y%m%dT%H%M%SZ").to_string()
}

pub fn action_to_ics(action: &Value, context: &Value) -> Result<String, String> {
    let title = action
        .get("title")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "这个行动项没有可识别的准确日期".to_string())?;
    let due_raw = action.get("dueAt").and_then(|v| v.as_str()).unwrap_or("");
    let due = chrono::DateTime::parse_from_rfc3339(due_raw)
        .or_else(|_| chrono::NaiveDate::parse_from_str(due_raw, "%Y-%m-%d").map(|d| {
            d.and_hms_opt(0, 0, 0)
                .unwrap()
                .and_utc()
                .fixed_offset()
        }))
        .map_err(|_| "这个行动项没有可识别的准确日期".to_string())?
        .with_timezone(&Utc);
    let start = format_utc(due);
    let end = format_utc(due + Duration::minutes(30));
    let course_id = context.get("courseId").and_then(|v| v.as_str()).unwrap_or("course");
    let thread_id = context.get("threadId").and_then(|v| v.as_str()).unwrap_or("thread");
    let action_id = action
        .get("id")
        .map(|v| match v {
            Value::String(s) => s.clone(),
            other => other.to_string(),
        })
        .unwrap_or_else(|| Utc::now().timestamp_millis().to_string());
    let uid = format!("{course_id}-{thread_id}-{action_id}@ed-digest.local");
    let description = [
        action.get("details").and_then(|v| v.as_str()),
        context.get("courseCode").and_then(|v| v.as_str()).or_else(|| context.get("courseName").and_then(|v| v.as_str())),
        context.get("sourceUrl").and_then(|v| v.as_str()),
    ]
    .into_iter()
    .flatten()
    .filter(|s| !s.is_empty())
    .collect::<Vec<_>>()
    .join("\n");
    let source_url = context.get("sourceUrl").and_then(|v| v.as_str()).unwrap_or("");

    let mut lines = vec![
        "BEGIN:VCALENDAR".into(),
        "VERSION:2.0".into(),
        "PRODID:-//Ed Digest//Course Action//EN".into(),
        "CALSCALE:GREGORIAN".into(),
        "BEGIN:VEVENT".into(),
        format!("UID:{}", escape_ics(&uid)),
        format!("DTSTAMP:{}", format_utc(Utc::now())),
        format!("DTSTART:{start}"),
        format!("DTEND:{end}"),
        format!("SUMMARY:{}", escape_ics(title)),
        format!("DESCRIPTION:{}", escape_ics(&description)),
    ];
    if !source_url.is_empty() {
        lines.push(format!("URL:{}", escape_ics(source_url)));
    }
    lines.push("END:VEVENT".into());
    lines.push("END:VCALENDAR".into());
    lines.push(String::new());
    Ok(lines.join("\r\n"))
}
