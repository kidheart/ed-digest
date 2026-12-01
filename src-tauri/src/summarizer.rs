use crate::core::priorities::{derive_priority, normalize_priority};
use crate::core::providers::{get_provider, normalize_ai_config};
use reqwest::Client;
use serde_json::{json, Map, Value};

const DIGEST_CATEGORIES: &[&str] = &["announcement", "assessment", "qa", "unresolved", "resources", "other"];
const SOURCE_LEVELS: &[&str] = &["staff", "accepted", "peer", "unresolved", "mixed"];
const ACTION_KINDS: &[&str] = &["deadline", "assessment", "class-change", "setup", "follow-up", "other"];

fn language_name(code: &str) -> &str {
    match code {
        "zh-CN" => "简体中文",
        "zh-TW" => "繁體中文",
        "en" => "English",
        "ms" => "Bahasa Melayu",
        "ja" => "日本語",
        "ko" => "한국어",
        other => other,
    }
}

fn system_prompt(summary_language: &str) -> String {
    let language = language_name(summary_language);
    format!(
        r#"You are a university course-forum digest assistant.
OUTPUT LANGUAGE: {language}. Every natural-language field MUST be written in {language}, translating from the posts' original language when they differ. The posts are usually in English — do NOT copy their language; always translate into {language}. The ONLY exception is "evidence.quote", which must stay an exact copy of the original text.
Read every supplied Ed Discussion post and reply.

Return ONLY one valid JSON object, with this exact shape:
{{
  "threads": [
    {{
      "number": 123,
      "oneLine": "Exactly one concise sentence that captures the whole thread.",
      "category": "announcement|assessment|qa|unresolved|resources|other",
      "priority": "urgent|important|normal|low",
      "priorityReason": "One short reason for this priority",
      "changeSummary": "What changed since the previous digest, or empty string for a new thread",
      "sourceLevel": "staff|accepted|peer|unresolved|mixed",
      "evidence": [{{"quote":"A short exact quote copied from the supplied content","authorRole":"staff|student|unknown"}}],
      "actions": [{{"title":"A concrete user action","dueAt":"ISO 8601 date/time or empty string","kind":"deadline|assessment|class-change|setup|follow-up|other","details":"One short instruction"}}],
      "details": ["Zero to four concrete facts, decisions, deadlines, procedures or staff clarifications"]
    }}
  ],
  "categorySummaries": {{
    "announcement": "Short synthesis or empty string",
    "assessment": "Short synthesis or empty string",
    "qa": "Short synthesis or empty string",
    "unresolved": "Short synthesis or empty string",
    "resources": "Short synthesis or empty string",
    "other": "Short synthesis or empty string"
  }},
  "overallSummary": "A final synthesis of the most important changes and actions."
}}

Rules:
1. Include every supplied thread exactly once, matched by its numeric thread number.
2. oneLine must be one sentence, not a title and not a paragraph.
3. Keep staff announcements, official clarifications, assessments, deadlines, grading and required actions exact.
4. Turn discussions into question → answer/conclusion knowledge; use unresolved when no reliable answer exists.
5. Extract useful procedures or experience even from leave requests and informal posts.
6. Do not reproduce, shorten, translate or invent URLs. The application preserves source URLs separately.
7. Do not merge courses, omit threads or invent facts.
8. Priority means urgent/important/normal/low as defined for course digests.
9. changeSummary describes only information added or changed since previousContent/previousSummary.
10. Every evidence quote must be copied exactly from supplied content and be no longer than 160 characters.
11. actions contain only concrete things the student can do. Keep dueAt empty when no exact date/time is stated.
12. LANGUAGE CHECK before you answer: oneLine, priorityReason, changeSummary, details, actions.title, actions.details, categorySummaries and overallSummary must all be in {language}. If any of them is in another language, translate it into {language} first. Only evidence.quote keeps the original wording."#
    )
}

pub fn extract_json(text: &str) -> Result<Value, String> {
    let trimmed = text.trim();
    let unfenced = trimmed
        .trim_start_matches("```json")
        .trim_start_matches("```JSON")
        .trim_start_matches("```")
        .trim_end_matches("```")
        .trim();
    if let Ok(v) = serde_json::from_str::<Value>(unfenced) {
        return Ok(v);
    }
    let start = unfenced.find('{').ok_or("模型没有返回可解析的结构化摘要")?;
    let end = unfenced.rfind('}').ok_or("模型没有返回可解析的结构化摘要")?;
    if end <= start {
        return Err("模型没有返回可解析的结构化摘要".into());
    }
    serde_json::from_str(&unfenced[start..=end]).map_err(|_| "模型没有返回可解析的结构化摘要".into())
}

pub fn chunks_by_characters(records: &[Value], max_characters: usize) -> Vec<Vec<Value>> {
    let mut chunks = Vec::new();
    let mut current = Vec::new();
    let mut current_length = 0usize;
    for record in records {
        let length = record.get("text").and_then(|v| v.as_str()).unwrap_or("").len() + 500;
        if !current.is_empty() && current_length + length > max_characters {
            chunks.push(std::mem::take(&mut current));
            current_length = 0;
        }
        current.push(record.clone());
        current_length += length;
    }
    if !current.is_empty() {
        chunks.push(current);
    }
    chunks
}

fn fallback_one_line(record: &Value) -> String {
    let re = regex::Regex::new(r"(?s)^【帖子.*?正文:\s*").unwrap();
    let body = re
        .replace(record.get("text").and_then(|v| v.as_str()).unwrap_or(""), "")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let body: String = body.chars().take(180).collect();
    if body.is_empty() {
        record
            .get("title")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| format!("帖子 #{} 有更新", record.get("number").unwrap_or(&json!(""))))
    } else {
        body
    }
}

fn normalize_structured_batch(batch: &[Value], parsed: &Value) -> Value {
    let by_number: Map<String, Value> = parsed
        .get("threads")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| {
                    let n = item.get("number")?.to_string();
                    Some((n, item.clone()))
                })
                .collect()
        })
        .unwrap_or_default();

    let threads: Vec<Value> = batch
        .iter()
        .map(|record| {
            let number_key = record.get("number").map(|v| v.to_string()).unwrap_or_default();
            let item = by_number.get(&number_key).cloned().unwrap_or(json!({}));
            let category = item
                .get("category")
                .and_then(|v| v.as_str())
                .filter(|c| DIGEST_CATEGORIES.contains(c))
                .unwrap_or("other");
            let mut rec = record.clone();
            if let Value::Object(ref mut m) = rec {
                m.insert("category".into(), json!(category));
            }
            let fallback_priority = derive_priority(&rec);
            let text = record.get("text").and_then(|v| v.as_str()).unwrap_or("");
            let evidence: Vec<Value> = item
                .get("evidence")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|entry| {
                            let quote: String = entry
                                .get("quote")
                                .and_then(|v| v.as_str())
                                .unwrap_or("")
                                .trim()
                                .chars()
                                .take(160)
                                .collect();
                            if quote.is_empty() || !text.contains(&quote) {
                                return None;
                            }
                            let role = entry
                                .get("authorRole")
                                .and_then(|v| v.as_str())
                                .filter(|r| matches!(*r, "staff" | "student" | "unknown"))
                                .unwrap_or("unknown");
                            Some(json!({ "quote": quote, "authorRole": role }))
                        })
                        .take(3)
                        .collect()
                })
                .unwrap_or_default();
            let actions: Vec<Value> = item
                .get("actions")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .enumerate()
                        .filter_map(|(index, action)| {
                            let title = action.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
                            if title.is_empty() {
                                return None;
                            }
                            let raw_due = action.get("dueAt").and_then(|v| v.as_str()).unwrap_or("").trim();
                            let due_at = if !raw_due.is_empty()
                                && (chrono::DateTime::parse_from_rfc3339(raw_due).is_ok()
                                    || chrono::NaiveDate::parse_from_str(raw_due, "%Y-%m-%d").is_ok())
                            {
                                raw_due.chars().take(80).collect::<String>()
                            } else {
                                String::new()
                            };
                            let kind = action
                                .get("kind")
                                .and_then(|v| v.as_str())
                                .filter(|k| ACTION_KINDS.contains(k))
                                .unwrap_or("other");
                            Some(json!({
                                "id": format!("{}-{}", record.get("number").unwrap_or(&json!(0)), index + 1),
                                "title": title.chars().take(160).collect::<String>(),
                                "dueAt": due_at,
                                "kind": kind,
                                "details": action.get("details").and_then(|v| v.as_str()).unwrap_or("").trim().chars().take(280).collect::<String>(),
                            }))
                        })
                        .take(5)
                        .collect()
                })
                .unwrap_or_default();

            let source_level = item
                .get("sourceLevel")
                .and_then(|v| v.as_str())
                .filter(|s| SOURCE_LEVELS.contains(s))
                .map(|s| s.to_string())
                .unwrap_or_else(|| {
                    if text.contains("【教学人员:") {
                        "staff".into()
                    } else if record.get("isAnswered").and_then(|v| v.as_bool()).unwrap_or(false) {
                        "accepted".into()
                    } else {
                        "unresolved".into()
                    }
                });

            json!({
                "number": record.get("number"),
                "oneLine": item.get("oneLine").and_then(|v| v.as_str()).filter(|s| !s.is_empty()).map(|s| s.to_string()).unwrap_or_else(|| fallback_one_line(record)),
                "category": category,
                "priority": normalize_priority(item.get("priority").and_then(|v| v.as_str()).unwrap_or(""), &fallback_priority),
                "priorityReason": item.get("priorityReason").and_then(|v| v.as_str()).unwrap_or("").chars().take(120).collect::<String>(),
                "changeSummary": item.get("changeSummary").and_then(|v| v.as_str()).unwrap_or("").chars().take(360).collect::<String>(),
                "sourceLevel": source_level,
                "evidence": evidence,
                "actions": actions,
                "details": item.get("details").and_then(|v| v.as_array()).map(|arr| arr.iter().filter_map(|d| d.as_str().map(|s| s.trim().to_string())).filter(|s| !s.is_empty()).take(4).collect::<Vec<_>>()).unwrap_or_default(),
            })
        })
        .collect();

    let mut category_summaries = Map::new();
    for category in DIGEST_CATEGORIES {
        category_summaries.insert(
            (*category).into(),
            json!(parsed
                .pointer(&format!("/categorySummaries/{category}"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()),
        );
    }
    json!({
        "threads": threads,
        "categorySummaries": category_summaries,
        "overallSummary": parsed.get("overallSummary").and_then(|v| v.as_str()).unwrap_or("").trim(),
    })
}

struct Generated {
    text: String,
    usage: Value,
}

fn usage_record(input: i64, output: i64) -> Value {
    json!({ "inputTokens": input, "outputTokens": output })
}

fn add_usage(target: &mut Value, usage: &Value) {
    if let Value::Object(ref mut map) = *target {
        let input = map.get("inputTokens").and_then(|v| v.as_i64()).unwrap_or(0)
            + usage.get("inputTokens").and_then(|v| v.as_i64()).unwrap_or(0);
        let output = map.get("outputTokens").and_then(|v| v.as_i64()).unwrap_or(0)
            + usage.get("outputTokens").and_then(|v| v.as_i64()).unwrap_or(0);
        let requests = map.get("requests").and_then(|v| v.as_i64()).unwrap_or(0) + 1;
        map.insert("inputTokens".into(), json!(input));
        map.insert("outputTokens".into(), json!(output));
        map.insert("requests".into(), json!(requests));
    }
}

async fn request_openai(ai: &Value, api_key: &str, messages: &[Value], max_tokens: u32) -> Result<Generated, String> {
    let base = ai.get("baseUrl").and_then(|v| v.as_str()).filter(|s| !s.is_empty()).ok_or("请填写 API Base URL")?;
    let provider_id = ai.get("providerId").and_then(|v| v.as_str()).unwrap_or("");
    let client = Client::new();
    let mut headers = reqwest::header::HeaderMap::new();
    headers.insert(reqwest::header::CONTENT_TYPE, "application/json".parse().unwrap());
    if !api_key.is_empty() {
        headers.insert(
            reqwest::header::AUTHORIZATION,
            format!("Bearer {api_key}").parse().map_err(|e: reqwest::header::InvalidHeaderValue| e.to_string())?,
        );
    }
    if provider_id == "openrouter" {
        headers.insert("HTTP-Referer", "https://ed-digest.local".parse().unwrap());
        headers.insert("X-Title", "Ed Digest".parse().unwrap());
    }
    let mut body = json!({
        "model": ai.get("model"),
        "max_tokens": max_tokens,
        "messages": messages,
    });
    if provider_id == "deepseek" {
        body.as_object_mut().unwrap().insert("thinking".into(), json!({ "type": "disabled" }));
    }
    let res = client
        .post(format!("{base}/chat/completions"))
        .headers(headers)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        return Err(format!(
            "{} API {status}: {}",
            get_provider(provider_id).name,
            text.chars().take(400).collect::<String>()
        ));
    }
    let data: Value = res.json().await.map_err(|e| e.to_string())?;
    let content = &data["choices"][0]["message"]["content"];
    let text = match content {
        Value::String(s) => s.clone(),
        Value::Array(arr) => arr.iter().filter_map(|p| p.get("text").and_then(|v| v.as_str())).collect::<Vec<_>>().join(""),
        _ => String::new(),
    };
    if text.is_empty() {
        return Err("模型返回了空内容".into());
    }
    Ok(Generated {
        text,
        usage: usage_record(
            data.pointer("/usage/prompt_tokens").and_then(|v| v.as_i64()).unwrap_or(0),
            data.pointer("/usage/completion_tokens").and_then(|v| v.as_i64()).unwrap_or(0),
        ),
    })
}

async fn request_anthropic(ai: &Value, api_key: &str, messages: &[Value], max_tokens: u32) -> Result<Generated, String> {
    let base = ai.get("baseUrl").and_then(|v| v.as_str()).unwrap_or("");
    let system = messages.iter().find(|m| m.get("role").and_then(|v| v.as_str()) == Some("system")).and_then(|m| m.get("content").and_then(|v| v.as_str())).unwrap_or("");
    let conversation: Vec<Value> = messages.iter().filter(|m| m.get("role").and_then(|v| v.as_str()) != Some("system")).cloned().collect();
    let client = Client::new();
    let res = client
        .post(format!("{base}/messages"))
        .header("x-api-key", api_key)
        .header("anthropic-version", "2023-06-01")
        .header(reqwest::header::CONTENT_TYPE, "application/json")
        .json(&json!({
            "model": ai.get("model"),
            "max_tokens": max_tokens,
            "system": system,
            "messages": conversation,
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        return Err(format!("Anthropic API {status}: {}", text.chars().take(400).collect::<String>()));
    }
    let data: Value = res.json().await.map_err(|e| e.to_string())?;
    let text = data
        .get("content")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter(|p| p.get("type").and_then(|v| v.as_str()) == Some("text"))
                .filter_map(|p| p.get("text").and_then(|v| v.as_str()))
                .collect::<Vec<_>>()
                .join("\n")
        })
        .unwrap_or_default();
    if text.is_empty() {
        return Err("模型返回了空内容".into());
    }
    Ok(Generated {
        text,
        usage: usage_record(
            data.pointer("/usage/input_tokens").and_then(|v| v.as_i64()).unwrap_or(0),
            data.pointer("/usage/output_tokens").and_then(|v| v.as_i64()).unwrap_or(0),
        ),
    })
}

async fn request_gemini(ai: &Value, api_key: &str, messages: &[Value], max_tokens: u32) -> Result<Generated, String> {
    let base = ai.get("baseUrl").and_then(|v| v.as_str()).unwrap_or("");
    let model = ai.get("model").and_then(|v| v.as_str()).unwrap_or("");
    let system = messages.iter().find(|m| m.get("role").and_then(|v| v.as_str()) == Some("system")).and_then(|m| m.get("content").and_then(|v| v.as_str())).unwrap_or("");
    let user_text = messages
        .iter()
        .filter(|m| m.get("role").and_then(|v| v.as_str()) != Some("system"))
        .filter_map(|m| m.get("content").and_then(|v| v.as_str()))
        .collect::<Vec<_>>()
        .join("\n\n");
    let url = format!(
        "{base}/models/{}:generateContent?key={}",
        urlencoding_approx(model),
        urlencoding_approx(api_key)
    );
    let client = Client::new();
    let res = client
        .post(url)
        .json(&json!({
            "systemInstruction": { "parts": [{ "text": system }] },
            "contents": [{ "role": "user", "parts": [{ "text": user_text }] }],
            "generationConfig": { "maxOutputTokens": max_tokens },
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        return Err(format!("Gemini API {status}: {}", text.chars().take(400).collect::<String>()));
    }
    let data: Value = res.json().await.map_err(|e| e.to_string())?;
    let text = data
        .pointer("/candidates/0/content/parts")
        .and_then(|v| v.as_array())
        .map(|arr| arr.iter().filter_map(|p| p.get("text").and_then(|v| v.as_str())).collect::<Vec<_>>().join(""))
        .unwrap_or_default();
    if text.is_empty() {
        return Err("模型返回了空内容".into());
    }
    Ok(Generated {
        text,
        usage: usage_record(
            data.pointer("/usageMetadata/promptTokenCount").and_then(|v| v.as_i64()).unwrap_or(0),
            data.pointer("/usageMetadata/candidatesTokenCount").and_then(|v| v.as_i64()).unwrap_or(0),
        ),
    })
}

fn urlencoding_approx(s: &str) -> String {
    url::form_urlencoded::byte_serialize(s.as_bytes()).collect()
}

pub async fn generate(ai_config: &Value, api_key: &str, messages: &[Value], max_tokens: u32) -> Result<Generated, String> {
    let ai = normalize_ai_config(ai_config);
    if ai.get("model").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
        return Err("请填写模型名称".into());
    }
    let provider = get_provider(ai.get("providerId").and_then(|v| v.as_str()).unwrap_or(""));
    if api_key.is_empty() && !provider.api_key_optional {
        return Err(format!("请填写 {} API Key", provider.name));
    }
    match ai.get("protocol").and_then(|v| v.as_str()).unwrap_or("openai") {
        "anthropic" => request_anthropic(&ai, api_key, messages, max_tokens).await,
        "gemini" => request_gemini(&ai, api_key, messages, max_tokens).await,
        _ => request_openai(&ai, api_key, messages, max_tokens).await,
    }
}

pub async fn summarize_course(
    ai: &Value,
    api_key: &str,
    course_name: &str,
    thread_records: &[Value],
    summary_language: &str,
) -> Result<Value, String> {
    let chunks = chunks_by_characters(thread_records, 45000);
    let mut batches = Vec::new();
    let mut usage = json!({ "inputTokens": 0, "outputTokens": 0, "requests": 0 });
    for chunk in &chunks {
        let payload: Vec<Value> = chunk
            .iter()
            .map(|record| {
                json!({
                    "number": record.get("number"),
                    "title": record.get("title"),
                    "type": record.get("type"),
                    "existingCategory": record.get("category"),
                    "isAnswered": record.get("isAnswered"),
                    "isPinned": record.get("isPinned"),
                    "previousSummary": record.get("previousSummary").unwrap_or(&json!("")),
                    "previousContent": record.get("previousText").unwrap_or(&json!("")),
                    "changedSinceLastDigest": record.get("deltaText").unwrap_or(&json!("")),
                    "content": record.get("text"),
                })
            })
            .collect();
        let generated = generate(
            ai,
            api_key,
            &[
                json!({ "role": "system", "content": system_prompt(summary_language) }),
                json!({ "role": "user", "content": format!(
                    "Course: {course_name}\n\nThreads in this batch:\n{}\n\nReminder: write every summary field in {} (translate from English where needed); only evidence.quote keeps the original wording.",
                    serde_json::to_string(&payload).unwrap_or_default(),
                    language_name(summary_language),
                ) }),
            ],
            7000,
        )
        .await?;
        add_usage(&mut usage, &generated.usage);
        let parsed = extract_json(&generated.text).unwrap_or_else(|_| {
            json!({
                "threads": [],
                "categorySummaries": {},
                "overallSummary": generated.text.chars().take(2000).collect::<String>(),
            })
        });
        batches.push(normalize_structured_batch(chunk, &parsed));
    }

    let threads: Vec<Value> = batches.iter().flat_map(|b| b["threads"].as_array().cloned().unwrap_or_default()).collect();
    let mut overall_summary = batches
        .iter()
        .filter_map(|b| b.get("overallSummary").and_then(|v| v.as_str()).filter(|s| !s.is_empty()))
        .collect::<Vec<_>>()
        .join(" ");
    let mut category_summaries = Map::new();
    for category in DIGEST_CATEGORIES {
        let joined = batches
            .iter()
            .filter_map(|b| b.pointer(&format!("/categorySummaries/{category}")).and_then(|v| v.as_str()).filter(|s| !s.is_empty()))
            .collect::<Vec<_>>()
            .join(" ");
        category_summaries.insert((*category).into(), json!(joined));
    }

    if batches.len() > 1 {
        let language = language_name(summary_language);
        let compact: Vec<Value> = threads
            .iter()
            .map(|t| {
                json!({
                    "number": t.get("number"),
                    "oneLine": t.get("oneLine"),
                    "category": t.get("category"),
                    "priority": t.get("priority"),
                })
            })
            .collect();
        let cats = DIGEST_CATEGORIES.iter().map(|c| format!("\"{c}\":\"...\"")).collect::<Vec<_>>().join(",");
        let generated = generate(
            ai,
            api_key,
            &[
                json!({ "role": "system", "content": format!("Write every output string in {language}, translating when the input is in another language. Return only JSON: {{\"overallSummary\":\"...\", \"categorySummaries\":{{{cats}}}}}. Do not add facts.") }),
                json!({ "role": "user", "content": format!("Course: {course_name}\nThread summaries:\n{}", serde_json::to_string(&compact).unwrap_or_default()) }),
            ],
            2500,
        )
        .await?;
        add_usage(&mut usage, &generated.usage);
        if let Ok(rollup) = extract_json(&generated.text) {
            if let Some(s) = rollup.get("overallSummary").and_then(|v| v.as_str()) {
                overall_summary = s.trim().to_string();
            }
            for category in DIGEST_CATEGORIES {
                if let Some(s) = rollup.pointer(&format!("/categorySummaries/{category}")).and_then(|v| v.as_str()) {
                    category_summaries.insert((*category).into(), json!(s.trim()));
                }
            }
        }
    }

    let ai_norm = normalize_ai_config(ai);
    Ok(json!({
        "threads": threads,
        "categorySummaries": category_summaries,
        "overallSummary": overall_summary,
        "aiUsage": {
            "inputTokens": usage.get("inputTokens"),
            "outputTokens": usage.get("outputTokens"),
            "requests": usage.get("requests"),
            "providerId": ai_norm.get("providerId"),
            "model": ai_norm.get("model"),
        }
    }))
}

pub async fn test_provider(ai: &Value, api_key: &str) -> Result<Value, String> {
    let mut tested = normalize_ai_config(ai);
    let mut available_models = Vec::new();
    if tested.get("providerId").and_then(|v| v.as_str()) == Some("deepseek") {
        let base = tested.get("baseUrl").and_then(|v| v.as_str()).unwrap_or("");
        let client = Client::new();
        let res = client
            .get(format!("{base}/models"))
            .header("Authorization", format!("Bearer {api_key}"))
            .send()
            .await
            .map_err(|e| e.to_string())?;
        if !res.status().is_success() {
            let status = res.status();
            let body = res.text().await.unwrap_or_default();
            return Err(format!("DeepSeek 模型检查失败（{status}）：{}", body.chars().take(300).collect::<String>()));
        }
        let data: Value = res.json().await.map_err(|e| e.to_string())?;
        available_models = data
            .get("data")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|m| m.get("id").and_then(|v| v.as_str()).map(|s| s.to_string())).collect())
            .unwrap_or_default();
        let current = tested.get("model").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let preferred = ["deepseek-v4-pro", current.as_str(), "deepseek-v4-flash"];
        let selected = preferred.iter().find(|m| available_models.iter().any(|a| a == **m));
        let Some(selected) = selected else {
            return Err(format!(
                "此 Key 没有可用的 DeepSeek V4 模型。接口返回：{}",
                if available_models.is_empty() {
                    "空列表".into()
                } else {
                    available_models.join("、")
                }
            ));
        };
        tested.as_object_mut().unwrap().insert("model".into(), json!(selected));
    }
    let generated = generate(
        &tested,
        api_key,
        &[
            json!({ "role": "system", "content": "You are a connection test. Follow the user exactly." }),
            json!({ "role": "user", "content": "Reply with exactly: OK" }),
        ],
        16,
    )
    .await?;
    Ok(json!({
        "ok": true,
        "response": generated.text.trim().chars().take(80).collect::<String>(),
        "selectedModel": tested.get("model"),
        "availableModels": available_models,
    }))
}

pub async fn answer_knowledge(ai: &Value, api_key: &str, query: &str, results: &[Value], summary_language: &str) -> Result<Value, String> {
    let language = language_name(summary_language);
    let sources: Vec<Value> = results
        .iter()
        .take(20)
        .enumerate()
        .map(|(index, item)| {
            json!({
                "sourceId": index + 1,
                "course": item.get("courseCode").or_else(|| item.get("courseName")),
                "threadNumber": item.pointer("/thread/number"),
                "title": item.pointer("/thread/title"),
                "summary": item.pointer("/thread/oneLine"),
                "change": item.pointer("/thread/changeSummary"),
                "details": item.pointer("/thread/details").unwrap_or(&json!([])),
                "evidence": item.pointer("/thread/evidence").unwrap_or(&json!([])),
                "sourceUrl": item.pointer("/thread/sourceUrl"),
            })
        })
        .collect();
    let generated = generate(
        ai,
        api_key,
        &[
            json!({ "role": "system", "content": format!("Answer in {language}, translating when the sources are in another language. Use only the supplied course-forum sources. If the sources do not answer the question, say so clearly. Return only JSON: {{\"answer\":\"...\", \"sourceIds\":[1,2], \"confidence\":\"high|medium|low\"}}. Never invent a policy, deadline, staff statement or URL.") }),
            json!({ "role": "user", "content": format!("Question: {query}\n\nSources:\n{}", serde_json::to_string(&sources).unwrap_or_default()) }),
        ],
        1800,
    )
    .await?;
    let parsed = extract_json(&generated.text)?;
    let source_ids: Vec<usize> = parsed
        .get("sourceIds")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_u64().map(|n| n as usize))
                .filter(|id| *id >= 1 && *id <= sources.len())
                .collect()
        })
        .unwrap_or_default();
    let selected: Vec<Value> = source_ids.iter().map(|id| sources[id - 1].clone()).collect();
    let confidence = parsed
        .get("confidence")
        .and_then(|v| v.as_str())
        .filter(|c| matches!(*c, "high" | "medium" | "low"))
        .unwrap_or("low");
    let ai_norm = normalize_ai_config(ai);
    Ok(json!({
        "answer": parsed.get("answer").and_then(|v| v.as_str()).unwrap_or("").trim(),
        "confidence": confidence,
        "sources": selected,
        "aiUsage": {
            "inputTokens": generated.usage.get("inputTokens"),
            "outputTokens": generated.usage.get("outputTokens"),
            "requests": 1,
            "providerId": ai_norm.get("providerId"),
            "model": ai_norm.get("model"),
        }
    }))
}
