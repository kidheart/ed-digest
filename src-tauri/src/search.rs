use once_cell::sync::Lazy;
use regex::Regex;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

#[derive(Clone)]
struct DomainConcept {
    key: &'static str,
    variants: &'static [&'static str],
}

const DOMAIN_CONCEPTS: &[DomainConcept] = &[
    DomainConcept { key: "lab", variants: &["applied class", "applied classes", "practical class", "practical classes", "practical", "practicals", "tutorial class", "tutorial classes", "tutorial session", "tutorial sessions", "laboratory", "laboratories", "labs", "lab", "实验课", "實驗課", "实践课", "實踐課", "实验室", "實驗室"] },
    DomainConcept { key: "assignment", variants: &["assignments", "assignment", "assessments", "assessment", "coursework", "作业", "作業", "考核"] },
    DomainConcept { key: "exam", variants: &["examinations", "examination", "exams", "exam", "quizzes", "quiz", "tests", "test", "考试", "考試", "测验", "測驗"] },
    DomainConcept { key: "deadline", variants: &["deadlines", "deadline", "due date", "due dates", "截止日期", "截止时间", "截止時間", "截止", "到期"] },
    DomainConcept { key: "submission", variants: &["submissions", "submission", "submitted", "submitting", "submit", "uploads", "uploaded", "uploading", "upload", "提交", "上交", "上传", "上傳"] },
    DomainConcept { key: "late-submission", variants: &["late submissions", "late submission", "submit late", "submitted late", "extension", "extensions", "special consideration", "迟交", "遲交", "晚交", "延期", "宽限", "寬限"] },
    DomainConcept { key: "lecture", variants: &["lectures", "lecture", "讲座", "講座", "大课", "大課"] },
    DomainConcept { key: "recording", variants: &["recordings", "recording", "recorded", "录播", "錄播", "录像", "錄像", "回放"] },
    DomainConcept { key: "grade", variants: &["grades", "grade", "marks", "mark", "scores", "score", "成绩", "成績", "分数", "分數"] },
    DomainConcept { key: "group", variants: &["group members", "group member", "groups", "group", "team members", "team member", "teams", "team", "组队", "組隊", "小组", "小組", "队友", "隊友"] },
    DomainConcept { key: "competition", variants: &["competitions", "competition", "kaggle", "竞赛", "競賽", "比赛", "比賽"] },
    DomainConcept { key: "staff", variants: &["teaching staff", "lecturers", "lecturer", "tutors", "tutor", "instructors", "instructor", "老师", "老師", "讲师", "講師", "教学人员", "教學人員"] },
];

static ENGLISH_STOP: Lazy<HashSet<&'static str>> = Lazy::new(|| {
    [
        "a", "about", "an", "and", "are", "can", "could", "do", "does", "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on", "please", "should", "the", "there", "this", "to", "us", "we", "what", "when", "where", "which", "who", "why", "will", "with", "would",
    ]
    .into_iter()
    .collect()
});

static ENGLISH_ACTION_QUERY: Lazy<HashSet<&'static str>> = Lazy::new(|| {
    [
        "doing", "happen", "happens", "happening", "need", "needed", "needs", "prepare", "preparing", "require", "required", "requires", "requirements", "task", "tasks",
    ]
    .into_iter()
    .collect()
});

static QUESTION_PATTERNS: Lazy<Vec<Regex>> = Lazy::new(|| {
    vec![
        Regex::new(r"请问|請問|我想知道|我想问|我想問|想知道|想问|想問|告诉我|告訴我").unwrap(),
        Regex::new(r"需要做些什么|需要做些什麼|需要做什么|需要做什麼|要做些什么|要做些什麼|要做什么|要做什麼|该做些什么|該做些什麼|该做什么|該做什麼").unwrap(),
        Regex::new(r"应该怎么办|應該怎麼辦|怎么办|怎麼辦|应该怎么做|應該怎麼做|怎么做|怎麼做|如何做|如何").unwrap(),
        Regex::new(r"是什么|是什麼|有什么|有什麼|有没有|有沒有|是否|哪些|什么|什麼|相关|相關|关于|關於").unwrap(),
        Regex::new(r"[吗嗎呢呀啊？?]").unwrap(),
    ]
});

static ACTION_INTENT: Lazy<Vec<Regex>> = Lazy::new(|| {
    vec![
        Regex::new(r"需要做些什么|需要做些什麼|需要做什么|需要做什麼|要做些什么|要做些什麼|要做什么|要做什麼|该做些什么|該做些什麼|该做什么|該做什麼|怎么办|怎麼辦|怎么做|怎麼做|如何").unwrap(),
        Regex::new(r"(?:要|需要|应该|應該|该|該).{0,4}(?:做|准备|準備|完成|提交|参加|參加|带|帶|安装|安裝|学习|學習).{0,4}(?:什么|什麼|哪些)?").unwrap(),
        Regex::new(r"(?i)\b(?:what|how)\b.{0,30}\b(?:do|doing|prepare|complete|submit|start|join|attend|need|should)\b").unwrap(),
        Regex::new(r"(?i)\bwhat\b.{0,20}\b(?:happen|happens|happening|requirements?|tasks?)\b").unwrap(),
        Regex::new(r"(?i)\b(?:what|which)\b.{0,20}\b(?:steps?|tasks?|requirements?)\b").unwrap(),
    ]
});

const ACTION_TERMS: &[&str] = &[
    "必须", "必須", "需要", "应当", "應當", "应该", "應該", "请", "請", "进行", "進行", "准备", "準備", "安装", "安裝", "练习", "練習", "步骤", "步驟", "前往", "参加", "參加", "预习", "預習", "完成", "加入", "注册", "註冊", "启用", "啟用", "提交", "上传", "上傳", "内容", "內容", "涵盖", "涵蓋", "演示", "示范", "示範", "构建", "構建", "must", "need", "needs", "needed", "should", "prepare", "install", "practice", "steps", "attend", "complete", "join", "register", "enable", "submit", "upload", "cover", "covers", "demonstrate", "demonstrates", "build", "builds",
];

fn field_weight(field: &str) -> f64 {
    match field {
        "title" => 9.0,
        "oneLine" => 7.0,
        "changeSummary" => 7.0,
        "actions" => 10.0,
        "details" => 8.0,
        "evidence" => 4.0,
        _ => 1.0,
    }
}

pub fn normalize_text(value: &str) -> String {
    let mut s = value.replace(['’', '‘'], "'");
    // NFKC approximation: lowercase + collapse whitespace
    s = s.to_lowercase();
    let collapsed = s.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed.trim().to_string()
}

fn is_latin_variant(value: &str) -> bool {
    Regex::new(r"(?i)^[a-z0-9][a-z0-9 ._+#/-]*$")
        .unwrap()
        .is_match(value)
}

pub fn contains_variant(text: &str, variant: &str) -> bool {
    let normalized_text = normalize_text(text);
    let normalized_variant = normalize_text(variant);
    if normalized_text.is_empty() || normalized_variant.is_empty() {
        return false;
    }
    if !is_latin_variant(&normalized_variant) {
        return normalized_text.contains(&normalized_variant);
    }
    // The `regex` crate does not support lookahead. Use a consuming trailing
    // delimiter instead of `(?=...)` so English whole-word matches work.
    let parts: Vec<String> = normalized_variant
        .split_whitespace()
        .map(|part| regex::escape(part))
        .collect();
    if parts.is_empty() {
        return false;
    }
    let body = parts.join(r"\s+");
    let pattern = format!(r"(^|[^a-z0-9]){body}([^a-z0-9]|$)");
    Regex::new(&pattern)
        .map(|re| re.is_match(&normalized_text))
        .unwrap_or(false)
}

fn remove_variant(text: &str, variant: &str) -> String {
    if text.is_empty() {
        return String::new();
    }
    let normalized_variant = normalize_text(variant);
    if is_latin_variant(&normalized_variant) {
        let parts: Vec<String> = normalized_variant
            .split_whitespace()
            .map(|part| regex::escape(part))
            .collect();
        if !parts.is_empty() {
            let body = parts.join(r"\s+");
            let pattern = format!(r"(?i)(^|[^a-z0-9]){body}([^a-z0-9]|$)");
            if let Ok(re) = Regex::new(&pattern) {
                return re.replace_all(text, " ").to_string();
            }
        }
    }
    text.split(&normalized_variant).collect::<Vec<_>>().join(" ")
}

fn query_concept(key: &str, variants: Vec<String>, source: &str) -> Value {
    let mut uniq = Vec::new();
    let mut seen = HashSet::new();
    for v in variants {
        let n = normalize_text(&v);
        if !n.is_empty() && seen.insert(n.clone()) {
            uniq.push(n);
        }
    }
    json!({ "key": key, "variants": uniq, "source": source })
}

pub fn build_search_query(query: &str) -> Value {
    let normalized = normalize_text(query);
    if normalized.is_empty() {
        return json!({ "raw": "", "concepts": [], "actionIntent": false });
    }
    let action_intent = ACTION_INTENT.iter().any(|re| re.is_match(&normalized));
    let mut concepts = Vec::new();
    let mut remaining = normalized.clone();

    for concept in DOMAIN_CONCEPTS {
        let matched: Vec<&str> = concept
            .variants
            .iter()
            .copied()
            .filter(|v| contains_variant(&normalized, v))
            .collect();
        if matched.is_empty() {
            continue;
        }
        concepts.push(query_concept(
            concept.key,
            concept.variants.iter().map(|s| s.to_string()).collect(),
            matched[0],
        ));
        let mut sorted = matched;
        sorted.sort_by_key(|a| std::cmp::Reverse(a.len()));
        for v in sorted {
            remaining = remove_variant(&remaining, v);
        }
    }

    for pattern in QUESTION_PATTERNS.iter() {
        remaining = pattern.replace_all(&remaining, " ").to_string();
    }

    let latin_re = Regex::new(r"(?i)[a-z0-9][a-z0-9_+#.-]*").unwrap();
    for m in latin_re.find_iter(&remaining) {
        let token = normalize_text(m.as_str());
        if token.len() < 2 || ENGLISH_STOP.contains(token.as_str()) {
            continue;
        }
        if action_intent && ENGLISH_ACTION_QUERY.contains(token.as_str()) {
            continue;
        }
        concepts.push(query_concept(&format!("term:{token}"), vec![token.clone()], &token));
    }

    let han_re = Regex::new(r"\p{Han}{2,}").unwrap();
    for m in han_re.find_iter(&remaining) {
        let chunk = m.as_str().to_string();
        let mut variants = vec![chunk.clone()];
        if chunk.chars().count() > 2 {
            let chars: Vec<char> = chunk.chars().collect();
            for i in 0..chars.len().saturating_sub(1) {
                variants.push(chars[i..i + 2].iter().collect());
            }
        }
        concepts.push(query_concept(&format!("term:{chunk}"), variants, &chunk));
    }

    let mut unique: HashMap<String, Value> = HashMap::new();
    for c in concepts {
        let key = c.get("key").and_then(|v| v.as_str()).unwrap_or("").to_string();
        unique.entry(key).or_insert(c);
    }

    json!({
        "raw": normalized,
        "concepts": unique.into_values().collect::<Vec<_>>(),
        "actionIntent": action_intent,
    })
}

fn document_fields(thread: &Value) -> HashMap<&'static str, Vec<String>> {
    let mut fields: HashMap<&'static str, Vec<String>> = HashMap::new();
    fields.insert("title", vec![thread.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string()]);
    fields.insert("oneLine", vec![thread.get("oneLine").and_then(|v| v.as_str()).unwrap_or("").to_string()]);
    fields.insert("changeSummary", vec![thread.get("changeSummary").and_then(|v| v.as_str()).unwrap_or("").to_string()]);
    let actions = thread
        .get("actions")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .flat_map(|a| {
                    [
                        a.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                        a.get("details").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                    ]
                })
                .collect()
        })
        .unwrap_or_default();
    fields.insert("actions", actions);
    let details = thread
        .get("details")
        .and_then(|v| v.as_array())
        .map(|arr| arr.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect())
        .unwrap_or_default();
    fields.insert("details", details);
    let evidence = thread
        .get("evidence")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.get("quote").and_then(|q| q.as_str()).map(|s| s.to_string()))
                .collect()
        })
        .unwrap_or_default();
    fields.insert("evidence", evidence);
    fields
}

fn count_action_terms(text: &str) -> usize {
    ACTION_TERMS.iter().filter(|t| contains_variant(text, t)).count()
}

pub fn score_document(thread: &Value, parsed_query: &Value) -> Option<Value> {
    let concepts = parsed_query.get("concepts")?.as_array()?;
    if concepts.is_empty() {
        return None;
    }
    let fields = document_fields(thread);
    let mut matches = Vec::new();

    for concept in concepts {
        let variants = concept.get("variants")?.as_array()?;
        let mut field_matches = Vec::new();
        for (field, values) in &fields {
            for value in values.iter().filter(|v| !v.is_empty()) {
                if let Some(variant) = variants.iter().find_map(|c| {
                    let v = c.as_str()?;
                    if contains_variant(value, v) {
                        Some(v.to_string())
                    } else {
                        None
                    }
                }) {
                    field_matches.push(json!({
                        "field": field,
                        "value": value,
                        "variant": variant,
                        "weight": field_weight(field),
                    }));
                }
            }
        }
        if !field_matches.is_empty() {
            matches.push(json!({ "concept": concept, "fieldMatches": field_matches }));
        }
    }

    let minimum = ((concepts.len() as f64) * 0.6).ceil().max(1.0) as usize;
    if matches.len() < minimum {
        return None;
    }

    let mut score = 0.0;
    for m in &matches {
        let mut weights: Vec<f64> = m["fieldMatches"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|i| i.get("weight").and_then(|v| v.as_f64()))
            .collect();
        weights.sort_by(|a, b| b.partial_cmp(a).unwrap());
        score += weights[0];
        for w in weights.iter().skip(1).take(3) {
            score += w * 0.25;
        }
    }
    let coverage = matches.len() as f64 / concepts.len() as f64;
    score += matches.len() as f64 * 4.0 + if coverage == 1.0 { 4.0 } else { 0.0 };

    let action_intent = parsed_query.get("actionIntent").and_then(|v| v.as_bool()).unwrap_or(false);
    let mut best_snippet = String::new();
    let mut best_snippet_score = -1.0_f64;
    if action_intent {
        for (field, values) in &fields {
            for value in values.iter().filter(|v| !v.is_empty()) {
                let matches_core = concepts.iter().any(|concept| {
                    concept
                        .get("variants")
                        .and_then(|v| v.as_array())
                        .map(|vars| vars.iter().any(|c| c.as_str().map(|v| contains_variant(value, v)).unwrap_or(false)))
                        .unwrap_or(false)
                });
                if !matches_core {
                    continue;
                }
                let action_terms = count_action_terms(value);
                if action_terms == 0 {
                    continue;
                }
                let snippet_score = field_weight(field) + (action_terms as f64 * 2.0).min(12.0);
                if snippet_score > best_snippet_score {
                    best_snippet_score = snippet_score;
                    best_snippet = value.clone();
                }
            }
        }
        if best_snippet_score > 0.0 {
            score += (best_snippet_score - 4.0).min(12.0);
        }
    }

    if best_snippet.is_empty() {
        let mut candidates: Vec<&Value> = matches
            .iter()
            .flat_map(|m| m["fieldMatches"].as_array().unwrap().iter())
            .collect();
        candidates.sort_by(|a, b| {
            b.get("weight")
                .and_then(|v| v.as_f64())
                .partial_cmp(&a.get("weight").and_then(|v| v.as_f64()))
                .unwrap()
        });
        best_snippet = candidates
            .first()
            .and_then(|c| c.get("value").and_then(|v| v.as_str()))
            .unwrap_or("")
            .to_string();
    }

    let matched_terms: Vec<Value> = matches
        .iter()
        .filter_map(|m| m.pointer("/concept/source").cloned())
        .collect();
    let mut matched_fields = HashSet::new();
    for m in &matches {
        for fm in m["fieldMatches"].as_array().unwrap() {
            if let Some(f) = fm.get("field").and_then(|v| v.as_str()) {
                matched_fields.insert(f.to_string());
            }
        }
    }

    Some(json!({
        "score": (score * 100.0).round() / 100.0,
        "matchedTerms": matched_terms,
        "matchedFields": matched_fields.into_iter().collect::<Vec<_>>(),
        "bestSnippet": best_snippet,
        "actionIntent": action_intent,
    }))
}
#[cfg(test)]
mod contains_tests {
    use super::*;

    #[test]
    fn contains_assignment_word() {
        assert!(contains_variant("assignment", "assignment"));
        assert!(contains_variant("Assignment 1 is released", "assignment"));
        assert!(contains_variant("assignment 1 is released", "assignment"));
        let q = build_search_query("assignment");
        eprintln!("{}", serde_json::to_string_pretty(&q).unwrap());
        assert_eq!(q["concepts"][0]["key"], "assignment");
    }
}
