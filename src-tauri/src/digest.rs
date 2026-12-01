use crate::core::priorities::{derive_priority, normalize_priority, priority_rank};
use crate::core::providers::get_provider;
use crate::ed_client::{normalize_courses, thread_to_record, thread_web_url, EdClient};
use crate::summarizer::summarize_course;
use chrono::{SecondsFormat, Utc};

/// Match Electron `toISOString().replace(/[:.]/g, '-')` — always UTC `Z`, never `+00:00`.
fn file_safe_timestamp(now: chrono::DateTime<Utc>) -> String {
    now.to_rfc3339_opts(SecondsFormat::Millis, true)
        .replace([':', '.'], "-")
}
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};
use std::collections::HashSet;

pub const SCAN_LIMIT: u32 = 100;
pub const MAX_THREAD_CHARS: usize = 8000;

pub fn signature(thread: &Value) -> String {
    let reply = thread
        .get("reply_count")
        .cloned()
        .or_else(|| thread.get("answers").and_then(|v| v.as_array()).map(|a| json!(a.len())))
        .unwrap_or(json!(0));
    let comment = thread
        .get("comment_count")
        .cloned()
        .or_else(|| thread.get("comments").and_then(|v| v.as_array()).map(|a| json!(a.len())))
        .unwrap_or(json!(0));
    format!(
        "{}|{}|{}|{}|{}",
        thread.get("created_at").and_then(|v| v.as_str()).unwrap_or(""),
        thread.get("updated_at").and_then(|v| v.as_str()).unwrap_or(""),
        reply,
        comment,
        if thread.get("is_answered").and_then(|v| v.as_bool()).unwrap_or(false) {
            1
        } else {
            0
        }
    )
}

pub fn course_label(course: &Value) -> String {
    let label = format!(
        "{} {}",
        course.get("code").and_then(|v| v.as_str()).unwrap_or(""),
        course.get("name").and_then(|v| v.as_str()).unwrap_or("")
    )
    .trim()
    .to_string();
    if label.is_empty() {
        format!("Course {}", course.get("id").unwrap_or(&json!("")))
    } else {
        label
    }
}

pub async fn scan_ed_courses(token: &str, preferred_region: &str) -> Result<Value, String> {
    let known = ["au", "us", "eu"];
    let regions: Vec<&str> = if known.contains(&preferred_region) {
        std::iter::once(preferred_region)
            .chain(known.iter().copied().filter(|r| *r != preferred_region))
            .collect()
    } else {
        known.to_vec()
    };
    let mut failures = Vec::new();
    for region in regions {
        let ed = EdClient::new(token, region);
        match ed.get_user().await {
            Ok(user_info) => {
                return Ok(json!({
                    "region": region,
                    "user": {
                        "id": user_info.pointer("/user/id"),
                        "name": user_info.pointer("/user/name").and_then(|v| v.as_str()).unwrap_or(""),
                    },
                    "courses": normalize_courses(&user_info),
                }));
            }
            Err(e) => failures.push(format!("{region}: {e}")),
        }
    }
    Err(format!(
        "无法连接 Ed。请确认 Token 正确且尚未撤销。已自动检查 Australia/Malaysia、United States 和 Europe。\n{}",
        failures.join("\n")
    ))
}

fn selected_courses(settings: &Value, all_courses: &[Value]) -> Vec<Value> {
    let wanted: HashSet<String> = settings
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
        .unwrap_or_default();
    if wanted.is_empty() {
        return vec![];
    }
    let metadata: Map<String, Value> = settings
        .get("selectedCourses")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|c| {
                    let id = c.get("id").map(|v| match v {
                        Value::String(s) => s.clone(),
                        other => other.to_string(),
                    })?;
                    Some((id, c.clone()))
                })
                .collect()
        })
        .unwrap_or_default();
    all_courses
        .iter()
        .filter(|c| {
            let id = c.get("id").map(|v| match v {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            }).unwrap_or_default();
            wanted.contains(&id)
        })
        .map(|c| {
            let id = c.get("id").map(|v| match v {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            }).unwrap_or_default();
            let mut out = c.clone();
            if let Some(meta) = metadata.get(&id) {
                if let (Value::Object(ref mut dest), Value::Object(src)) = (&mut out, meta) {
                    for (k, v) in src {
                        dest.insert(k.clone(), v.clone());
                    }
                }
            }
            out
        })
        .collect()
}

pub async fn initialize_baseline(
    settings: &Value,
    state: &Value,
    on_progress: std::sync::Arc<dyn Fn(Value) + Send + Sync>,
) -> Result<Value, String> {
    let token = settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("");
    let region = settings.get("edRegion").and_then(|v| v.as_str()).unwrap_or("au");
    let ed = EdClient::new(token, region);
    let user_info = ed.get_user().await?;
    let courses = selected_courses(settings, &normalize_courses(&user_info));
    if courses.is_empty() {
        return Err("请至少选择一门课程".into());
    }
    let mut threads = state.get("threads").cloned().unwrap_or(json!({}));
    let mut tracked = 0i64;
    for course in &courses {
        let label = course_label(course);
        let cid = course.get("id").map(|v| match v {
            Value::String(s) => s.clone(),
            other => other.to_string(),
        }).unwrap_or_default();
        on_progress(json!({ "stage": "baseline", "courseId": cid, "message": format!("正在建立 {label} 的更新基线…") }));
        let list = ed.list_threads(&cid, SCAN_LIMIT, 0, "new").await?;
        if let Value::Object(ref mut map) = threads {
            for thread in list {
                let tid = thread.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                map.insert(format!("{cid}:{tid}"), json!(signature(&thread)));
                tracked += 1;
            }
        }
    }
    Ok(json!({
        "threads": threads,
        "lastRun": Utc::now().to_rfc3339(),
        "baselineInitialized": true,
        "tracked": tracked,
    }))
}

fn preview_from_record(record: &Value) -> String {
    let re = regex::Regex::new(r"(?u)^【帖子[^】]*】[^|]+").unwrap();
    let body = re
        .replace(record.get("text").and_then(|v| v.as_str()).unwrap_or(""), "")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let body: String = body.chars().take(180).collect();
    if body.is_empty() {
        record.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string()
    } else {
        body
    }
}

fn extract_delta(previous_text: &str, current_text: &str) -> String {
    if previous_text.is_empty() || current_text.is_empty() || previous_text == current_text {
        return String::new();
    }
    if let Some(rest) = current_text.strip_prefix(previous_text) {
        return rest.trim().chars().take(5000).collect();
    }
    let previous: HashSet<&str> = previous_text.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
    current_text
        .lines()
        .map(|l| l.trim())
        .filter(|l| !l.is_empty() && !previous.contains(l))
        .collect::<Vec<_>>()
        .join("\n")
        .chars()
        .take(5000)
        .collect()
}

fn text_line_hashes(text: &str) -> Vec<String> {
    text.lines()
        .map(|l| l.trim())
        .filter(|l| !l.is_empty())
        .map(|line| {
            let mut hasher = Sha256::new();
            hasher.update(line.as_bytes());
            hex::encode(hasher.finalize())
        })
        .collect()
}

fn extract_delta_from_hashes(previous_hashes: &[String], current_text: &str) -> String {
    if previous_hashes.is_empty() {
        return String::new();
    }
    let previous: HashSet<&String> = previous_hashes.iter().collect();
    current_text
        .lines()
        .map(|l| l.trim())
        .filter(|l| !l.is_empty())
        .filter(|line| {
            let mut hasher = Sha256::new();
            hasher.update(line.as_bytes());
            let h = hex::encode(hasher.finalize());
            !previous.contains(&h)
        })
        .collect::<Vec<_>>()
        .join("\n")
        .chars()
        .take(5000)
        .collect()
}

fn enrich_thread_summaries(records: &[Value], structured: Option<&Value>) -> Vec<Value> {
    let summaries: Map<String, Value> = structured
        .and_then(|s| s.get("threads"))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| Some((item.get("number")?.to_string(), item.clone())))
                .collect()
        })
        .unwrap_or_default();
    records
        .iter()
        .map(|record| {
            let number_key = record.get("number").map(|v| v.to_string()).unwrap_or_default();
            let summary = summaries.get(&number_key).cloned().unwrap_or(json!({}));
            let one_line = summary
                .get("oneLine")
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .unwrap_or_else(|| preview_from_record(record));
            let category = summary.get("category").and_then(|v| v.as_str()).unwrap_or("other");
            let mut for_priority = record.clone();
            if let Value::Object(ref mut m) = for_priority {
                m.insert("oneLine".into(), json!(one_line.clone()));
                m.insert("category".into(), json!(category));
            }
            json!({
                "id": record.get("id"),
                "number": record.get("number"),
                "title": record.get("title"),
                "sourceUrl": record.get("sourceUrl"),
                "links": record.get("links").unwrap_or(&json!([])),
                "oneLine": one_line.trim(),
                "category": category,
                "priority": normalize_priority(summary.get("priority").and_then(|v| v.as_str()).unwrap_or(""), &derive_priority(&for_priority)),
                "priorityReason": summary.get("priorityReason").and_then(|v| v.as_str()).unwrap_or("").trim(),
                "changeSummary": summary.get("changeSummary").and_then(|v| v.as_str()).unwrap_or("").trim(),
                "sourceLevel": summary.get("sourceLevel").cloned().unwrap_or_else(|| {
                    let text = record.get("text").and_then(|v| v.as_str()).unwrap_or("");
                    if text.contains("【教学人员:") { json!("staff") }
                    else if record.get("isAnswered").and_then(|v| v.as_bool()).unwrap_or(false) { json!("accepted") }
                    else { json!("unresolved") }
                }),
                "evidence": summary.get("evidence").cloned().unwrap_or(json!([])),
                "actions": summary.get("actions").cloned().unwrap_or(json!([])),
                "details": summary.get("details").cloned().unwrap_or(json!([])),
                "isAnswered": record.get("isAnswered"),
                "isPinned": record.get("isPinned"),
            })
        })
        .collect()
}

fn digest_copy(language: &str) -> Value {
    if language == "en" {
        json!({
            "threadDigest": "One-line digest for every thread",
            "source": "Open original thread",
            "originalLinks": "Original links",
            "details": "Key details",
            "modules": "Topic modules",
            "overall": "Overall course summary",
            "noSummary": "No AI summary was generated; this preview comes from the original thread.",
        })
    } else {
        json!({
            "threadDigest": "逐帖一句话摘要",
            "source": "打开原帖",
            "originalLinks": "原帖及回复中的链接",
            "details": "关键信息",
            "modules": "分类专题",
            "overall": "课程更新总览",
            "noSummary": "未生成 AI 摘要，以下内容来自原帖预览。",
        })
    }
}

fn category_labels(language: &str) -> Map<String, Value> {
    let pairs = if language == "en" {
        [
            ("announcement", "Important announcements"),
            ("assessment", "Assessments, exams and grading"),
            ("qa", "Questions and confirmed answers"),
            ("unresolved", "Unresolved"),
            ("resources", "Resources, tools and links"),
            ("other", "Other useful information"),
        ]
    } else {
        [
            ("announcement", "重要公告"),
            ("assessment", "作业、考试与评分"),
            ("qa", "问题与已确认答案"),
            ("unresolved", "尚未解决"),
            ("resources", "资料、工具与链接"),
            ("other", "其他有用信息"),
        ]
    };
    pairs.into_iter().map(|(k, v)| (k.into(), json!(v))).collect()
}

fn render_structured_markdown(
    course_name: &str,
    thread_summaries: &[Value],
    category_summaries: &Value,
    overall_summary: &str,
    language: &str,
    ai_available: bool,
) -> String {
    let copy = digest_copy(language);
    let labels = category_labels(language);
    let mut lines = vec![
        format!("# {course_name}"),
        String::new(),
        format!("## {}", copy["threadDigest"].as_str().unwrap_or("")),
        String::new(),
    ];
    if !ai_available {
        lines.push(format!("> {}", copy["noSummary"].as_str().unwrap_or("")));
        lines.push(String::new());
    }
    for thread in thread_summaries {
        lines.push(format!(
            "### #{} · {}",
            thread.get("number").unwrap_or(&json!("")),
            thread.get("title").and_then(|v| v.as_str()).unwrap_or("")
        ));
        lines.push(String::new());
        lines.push(thread.get("oneLine").and_then(|v| v.as_str()).unwrap_or("").to_string());
        lines.push(String::new());
        let cat = thread.get("category").and_then(|v| v.as_str()).unwrap_or("other");
        lines.push(format!(
            "- {}",
            labels.get(cat).and_then(|v| v.as_str()).or_else(|| labels.get("other").and_then(|v| v.as_str())).unwrap_or(cat)
        ));
        lines.push(format!(
            "- [{}]({})",
            copy["source"].as_str().unwrap_or("source"),
            thread.get("sourceUrl").and_then(|v| v.as_str()).unwrap_or("")
        ));
        if let Some(details) = thread.get("details").and_then(|v| v.as_array()).filter(|a| !a.is_empty()) {
            lines.push(format!("- **{}**", copy["details"].as_str().unwrap_or("details")));
            for d in details {
                lines.push(format!("  - {}", d.as_str().unwrap_or("")));
            }
        }
        if let Some(links) = thread.get("links").and_then(|v| v.as_array()).filter(|a| !a.is_empty()) {
            lines.push(format!("- **{}**", copy["originalLinks"].as_str().unwrap_or("links")));
            for url in links {
                lines.push(format!("  - {}", url.as_str().unwrap_or("")));
            }
        }
        lines.push(String::new());
    }
    lines.push(format!("## {}", copy["modules"].as_str().unwrap_or("")));
    lines.push(String::new());
    for (category, label) in &labels {
        let members: Vec<&Value> = thread_summaries
            .iter()
            .filter(|t| t.get("category").and_then(|v| v.as_str()) == Some(category.as_str()))
            .collect();
        let summary = category_summaries.get(category).and_then(|v| v.as_str()).unwrap_or("");
        if members.is_empty() && summary.is_empty() {
            continue;
        }
        lines.push(format!("### {}", label.as_str().unwrap_or(category)));
        lines.push(String::new());
        if !summary.is_empty() {
            lines.push(summary.to_string());
            lines.push(String::new());
        }
        let nums = members
            .iter()
            .map(|t| format!("#{}", t.get("number").unwrap_or(&json!(""))))
            .collect::<Vec<_>>()
            .join("、");
        lines.push(format!("相关帖子：{nums}"));
        lines.push(String::new());
    }
    lines.push(format!("## {}", copy["overall"].as_str().unwrap_or("")));
    lines.push(String::new());
    if overall_summary.is_empty() {
        lines.push(
            thread_summaries
                .iter()
                .filter_map(|t| t.get("oneLine").and_then(|v| v.as_str()))
                .collect::<Vec<_>>()
                .join(" "),
        );
    } else {
        lines.push(overall_summary.to_string());
    }
    lines.join("\n")
}

pub async fn run_digest(settings: &Value, state: &Value, on_progress: std::sync::Arc<dyn Fn(Value) + Send + Sync>) -> Result<Value, String> {
    let token = settings.get("edToken").and_then(|v| v.as_str()).unwrap_or("");
    let region = settings.get("edRegion").and_then(|v| v.as_str()).unwrap_or("au");
    let ed = EdClient::new(token, region);
    on_progress(json!({ "stage": "courses", "message": "正在读取已选择的课程…" }));
    let user_info = ed.get_user().await?;
    let courses = selected_courses(settings, &normalize_courses(&user_info));
    if courses.is_empty() {
        return Err("尚未选择课程，请先打开设置完成课程选择".into());
    }

    let mut next_threads = state.get("threads").cloned().unwrap_or(json!({}));
    let mut thread_snapshots = state.get("threadSnapshots").cloned().unwrap_or(json!({}));
    let mut digests = Vec::new();
    let mut errors = Vec::new();
    let mut updated_threads = 0i64;
    let mut total_usage = json!({ "inputTokens": 0, "outputTokens": 0, "requests": 0 });
    let provider = get_provider(settings.pointer("/ai/providerId").and_then(|v| v.as_str()).unwrap_or("deepseek"));
    let ai_available = !settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("").is_empty() || provider.api_key_optional;
    let ignored: HashSet<String> = settings
        .get("ignoredThreads")
        .and_then(|v| v.as_array())
        .map(|arr| arr.iter().filter_map(|i| i.get("key").and_then(|v| v.as_str()).map(|s| s.to_string())).collect())
        .unwrap_or_default();
    let summary_language = settings.get("summaryLanguage").and_then(|v| v.as_str()).unwrap_or("zh-CN");

    for course in &courses {
        let label = course_label(course);
        let cid = course.get("id").map(|v| match v {
            Value::String(s) => s.clone(),
            other => other.to_string(),
        }).unwrap_or_default();
        on_progress(json!({ "stage": "scan", "courseId": cid, "message": format!("扫描 {label}…") }));
        let list = match ed.list_threads(&cid, SCAN_LIMIT, 0, "new").await {
            Ok(l) => l,
            Err(e) => {
                errors.push(json!({ "courseId": cid, "courseName": label, "error": e }));
                continue;
            }
        };

        if let Value::Object(ref mut map) = next_threads {
            for thread in &list {
                let tid = thread.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                let key = format!("{cid}:{tid}");
                if ignored.contains(&key) {
                    map.insert(key, json!(signature(thread)));
                }
            }
        }

        let changed: Vec<Value> = list
            .into_iter()
            .filter(|thread| {
                let tid = thread.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                let key = format!("{cid}:{tid}");
                if ignored.contains(&key) {
                    return false;
                }
                let prev = next_threads.get(&key).and_then(|v| v.as_str()).unwrap_or("");
                prev != signature(thread)
            })
            .collect();
        if changed.is_empty() {
            continue;
        }

        on_progress(json!({
            "stage": "details",
            "courseId": cid,
            "message": format!("{label}：读取 {} 个有更新的帖子…", changed.len())
        }));

        let mut records = Vec::new();
        let mut pending_signatures = Map::new();
        for thread in &changed {
            let tid = thread.get("id").map(|v| match v {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            }).unwrap_or_default();
            match ed.get_thread(&tid).await {
                Ok(detail) => {
                    let users = detail.get("users").and_then(|v| v.as_array()).cloned().unwrap_or_default();
                    let mut record = thread_to_record(&detail, &users, region, &cid);
                    let text = record.get("text").and_then(|v| v.as_str()).unwrap_or("").to_string();
                    if text.len() > MAX_THREAD_CHARS {
                        let truncated: String = text.chars().take(MAX_THREAD_CHARS).collect();
                        if let Value::Object(ref mut m) = record {
                            m.insert("text".into(), json!(format!("{truncated}\n…(内容过长已截断)")));
                        }
                    }
                    let key = format!("{cid}:{tid}");
                    let previous = thread_snapshots.get(&key).cloned().unwrap_or(json!({}));
                    let current_text = record.get("text").and_then(|v| v.as_str()).unwrap_or("").to_string();
                    let delta = if let Some(hashes) = previous.get("lineHashes").and_then(|v| v.as_array()) {
                        let hs: Vec<String> = hashes.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect();
                        extract_delta_from_hashes(&hs, &current_text)
                    } else {
                        extract_delta(previous.get("text").and_then(|v| v.as_str()).unwrap_or(""), &current_text)
                    };
                    if let Value::Object(ref mut m) = record {
                        m.insert("previousText".into(), json!(""));
                        m.insert("previousSummary".into(), previous.get("oneLine").cloned().unwrap_or(json!("")));
                        m.insert("deltaText".into(), json!(delta));
                    }
                    records.push(record);
                    pending_signatures.insert(key, json!(signature(thread)));
                    tokio::time::sleep(std::time::Duration::from_millis(180)).await;
                }
                Err(e) => {
                    records.push(json!({
                        "id": thread.get("id"),
                        "number": thread.get("number"),
                        "title": thread.get("title").and_then(|v| v.as_str()).unwrap_or("Untitled"),
                        "type": thread.get("type").and_then(|v| v.as_str()).unwrap_or("post"),
                        "category": thread.get("category").and_then(|v| v.as_str()).unwrap_or("无"),
                        "isAnswered": thread.get("is_answered").and_then(|v| v.as_bool()).unwrap_or(false),
                        "isPinned": thread.get("is_pinned").and_then(|v| v.as_bool()).unwrap_or(false),
                        "text": format!("【帖子 #{}】{}\n(详情读取失败: {e})", thread.get("number").unwrap_or(&json!("")), thread.get("title").and_then(|v| v.as_str()).unwrap_or("")),
                        "links": [],
                        "sourceUrl": thread_web_url(region, &cid, &tid),
                    }));
                }
            }
        }

        let mut mode = "summary";
        let structured;
        let mut ai_usage = Value::Null;
        let markdown;
        if !ai_available {
            mode = "listing";
            let mut thread_summaries = enrich_thread_summaries(&records, None);
            thread_summaries.sort_by(|a, b| {
                priority_rank(a.get("priority").and_then(|v| v.as_str()).unwrap_or("normal"))
                    .cmp(&priority_rank(b.get("priority").and_then(|v| v.as_str()).unwrap_or("normal")))
            });
            markdown = render_structured_markdown(&label, &thread_summaries, &json!({}), "", summary_language, false);
            structured = json!({ "threads": thread_summaries, "categorySummaries": {}, "overallSummary": "" });
        } else {
            on_progress(json!({ "stage": "summarize", "courseId": cid, "message": format!("{label}：AI 正在总结…") }));
            let api_key = settings.get("aiApiKey").and_then(|v| v.as_str()).unwrap_or("");
            match summarize_course(settings.get("ai").unwrap_or(&json!({})), api_key, &label, &records, summary_language).await {
                Ok(ai_summary) => {
                    let mut thread_summaries = enrich_thread_summaries(&records, Some(&ai_summary));
                    thread_summaries.sort_by(|a, b| {
                        priority_rank(a.get("priority").and_then(|v| v.as_str()).unwrap_or("normal"))
                            .cmp(&priority_rank(b.get("priority").and_then(|v| v.as_str()).unwrap_or("normal")))
                    });
                    if let Some(u) = ai_summary.get("aiUsage") {
                        ai_usage = u.clone();
                        if let Value::Object(ref mut total) = total_usage {
                            for key in ["inputTokens", "outputTokens", "requests"] {
                                let cur = total.get(key).and_then(|v| v.as_i64()).unwrap_or(0);
                                let add = u.get(key).and_then(|v| v.as_i64()).unwrap_or(0);
                                total.insert(key.into(), json!(cur + add));
                            }
                        }
                    }
                    markdown = render_structured_markdown(
                        &label,
                        &thread_summaries,
                        ai_summary.get("categorySummaries").unwrap_or(&json!({})),
                        ai_summary.get("overallSummary").and_then(|v| v.as_str()).unwrap_or(""),
                        summary_language,
                        true,
                    );
                    structured = json!({
                        "threads": thread_summaries,
                        "categorySummaries": ai_summary.get("categorySummaries").unwrap_or(&json!({})),
                        "overallSummary": ai_summary.get("overallSummary").unwrap_or(&json!("")),
                    });
                }
                Err(e) => {
                    errors.push(json!({ "courseId": cid, "courseName": label, "error": e }));
                    mode = "listing";
                    let mut thread_summaries = enrich_thread_summaries(&records, None);
                    thread_summaries.sort_by(|a, b| {
                        priority_rank(a.get("priority").and_then(|v| v.as_str()).unwrap_or("normal"))
                            .cmp(&priority_rank(b.get("priority").and_then(|v| v.as_str()).unwrap_or("normal")))
                    });
                    markdown = render_structured_markdown(&label, &thread_summaries, &json!({}), "", summary_language, false);
                    structured = json!({ "threads": thread_summaries, "categorySummaries": {}, "overallSummary": "" });
                }
            }
        }

        if let Value::Object(ref mut map) = next_threads {
            for (k, v) in pending_signatures {
                map.insert(k, v);
            }
        }
        if let Some(threads) = structured.get("threads").and_then(|v| v.as_array()) {
            for thread_summary in threads {
                let number = thread_summary.get("number").map(|v| v.to_string()).unwrap_or_default();
                let Some(record) = records.iter().find(|r| r.get("number").map(|v| v.to_string()).unwrap_or_default() == number) else {
                    continue;
                };
                let rid = record.get("id").map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                }).unwrap_or_default();
                if let Value::Object(ref mut map) = thread_snapshots {
                    map.insert(
                        format!("{cid}:{rid}"),
                        json!({
                            "lineHashes": text_line_hashes(record.get("text").and_then(|v| v.as_str()).unwrap_or("")),
                            "oneLine": thread_summary.get("oneLine"),
                            "sourceLevel": thread_summary.get("sourceLevel"),
                            "savedAt": Utc::now().to_rfc3339(),
                        }),
                    );
                }
            }
        }

        let now = Utc::now();
        let id = format!("{}-course-{cid}", file_safe_timestamp(now));
        digests.push(json!({
            "id": id,
            "courseId": course.get("id"),
            "courseCode": course.get("code").and_then(|v| v.as_str()).unwrap_or(""),
            "courseName": course.get("name").and_then(|v| v.as_str()).unwrap_or(""),
            "title": label,
            "createdAt": now.to_rfc3339_opts(SecondsFormat::Millis, true),
            "updatedThreads": changed.len(),
            "mode": mode,
            "summaryLanguage": summary_language,
            "markdown": markdown,
            "threadSummaries": structured.get("threads"),
            "categorySummaries": structured.get("categorySummaries"),
            "overallSummary": structured.get("overallSummary"),
            "aiUsage": ai_usage,
        }));
        updated_threads += changed.len() as i64;
    }

    let now = Utc::now();
    let mut new_state = state.clone();
    if let Value::Object(ref mut map) = new_state {
        map.insert("threads".into(), next_threads);
        map.insert("threadSnapshots".into(), thread_snapshots);
        map.insert("lastRun".into(), json!(now.to_rfc3339_opts(SecondsFormat::Millis, true)));
    }
    Ok(json!({
        "digests": digests,
        "newState": new_state,
        "run": {
            "id": file_safe_timestamp(now),
            "createdAt": now.to_rfc3339_opts(SecondsFormat::Millis, true),
            "courseCount": courses.len(),
            "digestCount": digests.len(),
            "updatedThreads": updated_threads,
            "errors": errors,
            "aiUsage": {
                "inputTokens": total_usage.get("inputTokens"),
                "outputTokens": total_usage.get("outputTokens"),
                "requests": total_usage.get("requests"),
                "providerId": settings.pointer("/ai/providerId").unwrap_or(&json!("")),
                "model": settings.pointer("/ai/model").unwrap_or(&json!("")),
            }
        }
    }))
}
