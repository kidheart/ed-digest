use reqwest::Client;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

pub fn region_base(region: &str) -> &'static str {
    match region {
        "us" => "https://us.edstem.org/api",
        "eu" => "https://eu.edstem.org/api",
        _ => "https://edstem.org/api",
    }
}

pub fn region_web_base(region: &str) -> &'static str {
    match region {
        "us" => "https://edstem.org/us",
        "eu" => "https://edstem.org/eu",
        _ => "https://edstem.org/au",
    }
}

pub struct EdClient {
    client: Client,
    token: String,
    region: String,
    base: String,
}

impl EdClient {
    pub fn new(token: &str, region: &str) -> Self {
        Self {
            client: Client::new(),
            token: token.to_string(),
            region: region.to_string(),
            base: region_base(region).to_string(),
        }
    }

    pub async fn request(&self, path: &str, params: &[(&str, String)]) -> Result<Value, String> {
        let mut url = reqwest::Url::parse(&format!("{}{}", self.base, path)).map_err(|e| e.to_string())?;
        {
            let mut qp = url.query_pairs_mut();
            for (k, v) in params {
                qp.append_pair(k, v);
            }
        }
        let res = self
            .client
            .get(url)
            .header("Authorization", format!("Bearer {}", self.token))
            .send()
            .await
            .map_err(|e| e.to_string())?;
        if !res.status().is_success() {
            let status = res.status();
            let body = res.text().await.unwrap_or_default();
            return Err(format!("Ed API {status} {path}: {}", body.chars().take(200).collect::<String>()));
        }
        res.json().await.map_err(|e| e.to_string())
    }

    pub async fn get_user(&self) -> Result<Value, String> {
        self.request("/user", &[]).await
    }

    pub async fn list_threads(&self, course_id: &str, limit: u32, offset: u32, sort: &str) -> Result<Vec<Value>, String> {
        let data = self
            .request(
                &format!("/courses/{course_id}/threads"),
                &[
                    ("limit", limit.to_string()),
                    ("offset", offset.to_string()),
                    ("sort", sort.to_string()),
                ],
            )
            .await?;
        Ok(data
            .get("threads")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default())
    }

    pub async fn get_thread(&self, thread_id: &str) -> Result<Value, String> {
        let data = self.request(&format!("/threads/{thread_id}"), &[]).await?;
        data.get("thread")
            .cloned()
            .ok_or_else(|| "missing thread".into())
    }

    pub fn region(&self) -> &str {
        &self.region
    }
}

pub fn document_to_text(document: &Value) -> String {
    match document {
        Value::Null => String::new(),
        Value::String(s) => s.trim().to_string(),
        Value::Array(arr) => arr
            .iter()
            .map(document_to_text)
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join("\n"),
        Value::Object(map) => map
            .values()
            .map(document_to_text)
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join("\n"),
        other => other.to_string().trim().to_string(),
    }
}

fn collect_documents(thread: &Value) -> Vec<Value> {
    let mut documents = vec![thread.get("document").cloned().unwrap_or(Value::Null)];
    fn walk(items: Option<&Vec<Value>>, documents: &mut Vec<Value>) {
        for item in items.into_iter().flatten() {
            documents.push(item.get("document").cloned().unwrap_or(Value::Null));
            walk(item.get("comments").and_then(|v| v.as_array()), documents);
            walk(item.get("answers").and_then(|v| v.as_array()), documents);
        }
    }
    walk(thread.get("answers").and_then(|v| v.as_array()), &mut documents);
    walk(thread.get("comments").and_then(|v| v.as_array()), &mut documents);
    documents
}

pub fn extract_urls(thread: &Value) -> Vec<String> {
    let re = regex::Regex::new(r#"https?://[^\s<>"'`\\]+"#).unwrap();
    let mut urls = HashSet::new();
    for document in collect_documents(thread) {
        let text = document_to_text(&document).replace("\\/", "/");
        for m in re.find_iter(&text) {
            let mut url = m.as_str().to_string();
            while url
                .chars()
                .last()
                .map(|c| "),.!;:!?，。；：！？".contains(c))
                .unwrap_or(false)
            {
                url.pop();
            }
            url = url.replace("&amp;", "&");
            if let Ok(parsed) = url::Url::parse(&url) {
                if parsed.scheme() == "http" || parsed.scheme() == "https" {
                    urls.insert(url);
                }
            }
        }
    }
    urls.into_iter().collect()
}

pub fn thread_web_url(region: &str, course_id: &str, thread_id: &str) -> String {
    format!(
        "{}/courses/{}/discussion/{}",
        region_web_base(region),
        course_id,
        thread_id
    )
}

pub fn thread_to_text(thread: &Value, users: &[Value]) -> String {
    let mut user_map: HashMap<String, &Value> = HashMap::new();
    for u in users {
        if let Some(id) = u.get("id") {
            user_map.insert(id.to_string(), u);
        }
    }
    let who = |user_id: &Value| -> String {
        let key = user_id.to_string();
        let Some(u) = user_map.get(&key) else {
            return "匿名/未知用户".into();
        };
        let role = u
            .get("course_role")
            .or_else(|| u.get("role"))
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let is_staff = matches!(role, "admin" | "staff" | "mentor" | "tutor" | "teacher");
        let name = u.get("name").and_then(|v| v.as_str()).unwrap_or("用户");
        if is_staff {
            format!("{name}【教学人员:{role}】")
        } else {
            name.to_string()
        }
    };

    let mut lines = Vec::new();
    lines.push(format!(
        "【帖子 #{}】{}",
        thread.get("number").unwrap_or(&json!("")),
        thread.get("title").and_then(|v| v.as_str()).unwrap_or("")
    ));
    lines.push(format!(
        "类型: {} | 分类: {} | 发布: {}",
        thread.get("type").and_then(|v| v.as_str()).unwrap_or("post"),
        thread.get("category").and_then(|v| v.as_str()).unwrap_or("无"),
        thread.get("created_at").and_then(|v| v.as_str()).unwrap_or("")
    ));
    if thread.get("is_pinned").and_then(|v| v.as_bool()).unwrap_or(false) {
        lines.push("⚠ 置顶帖".into());
    }
    if thread.get("is_answered").and_then(|v| v.as_bool()).unwrap_or(false) {
        lines.push("状态: 已解答".into());
    }
    lines.push(format!(
        "作者: {}",
        who(thread.get("user_id").unwrap_or(&Value::Null))
    ));
    lines.push(format!(
        "正文: {}",
        document_to_text(thread.get("document").unwrap_or(&Value::Null))
    ));

    fn walk(items: Option<&Vec<Value>>, label: &str, depth: usize, lines: &mut Vec<String>, who: &dyn Fn(&Value) -> String) {
        for item in items.into_iter().flatten() {
            let indent = "  ".repeat(depth);
            lines.push(format!(
                "{indent}[{label}] {}: {}",
                who(item.get("user_id").unwrap_or(&Value::Null)),
                document_to_text(item.get("document").unwrap_or(&Value::Null))
            ));
            walk(item.get("comments").and_then(|v| v.as_array()), "追评", depth + 1, lines, who);
        }
    }
    walk(thread.get("answers").and_then(|v| v.as_array()), "回答", 1, &mut lines, &who);
    walk(thread.get("comments").and_then(|v| v.as_array()), "评论", 1, &mut lines, &who);
    lines.join("\n")
}

pub fn thread_to_record(thread: &Value, users: &[Value], region: &str, course_id: &str) -> Value {
    let id = thread.get("id").cloned().unwrap_or(Value::Null);
    json!({
        "id": id,
        "number": thread.get("number"),
        "title": thread.get("title").and_then(|v| v.as_str()).unwrap_or("Untitled"),
        "type": thread.get("type").and_then(|v| v.as_str()).unwrap_or("post"),
        "category": thread.get("category").and_then(|v| v.as_str()).unwrap_or("无"),
        "isAnswered": thread.get("is_answered").and_then(|v| v.as_bool()).unwrap_or(false),
        "isPinned": thread.get("is_pinned").and_then(|v| v.as_bool()).unwrap_or(false),
        "createdAt": thread.get("created_at"),
        "text": thread_to_text(thread, users),
        "links": extract_urls(thread),
        "sourceUrl": thread_web_url(region, course_id, &match thread.get("id") {
            Some(Value::String(s)) => s.clone(),
            Some(other) => other.to_string(),
            None => String::new(),
        }),
    })
}

pub fn normalize_courses(user_info: &Value) -> Vec<Value> {
    let mut courses: Vec<Value> = user_info
        .get("courses")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .map(|entry| entry.get("course").cloned().unwrap_or(entry))
        .filter(|c| c.get("id").is_some())
        .map(|course| {
            json!({
                "id": course.get("id"),
                "code": course.get("code").and_then(|v| v.as_str()).unwrap_or(""),
                "name": course.get("name").and_then(|v| v.as_str()).unwrap_or(""),
                "status": course.get("status").and_then(|v| v.as_str()).unwrap_or("unknown"),
                "year": course.get("year"),
                "session": course.get("session").or_else(|| course.get("period")).and_then(|v| v.as_str()).unwrap_or(""),
                "createdAt": course.get("created_at"),
            })
        })
        .collect();
    courses.sort_by(|a, b| {
        let status_score = |s: &str| match s {
            "active" => 0,
            "archived" => 2,
            _ => 1,
        };
        let as_ = status_score(a.get("status").and_then(|v| v.as_str()).unwrap_or(""));
        let bs = status_score(b.get("status").and_then(|v| v.as_str()).unwrap_or(""));
        as_.cmp(&bs).then_with(|| {
            let ay = a.get("year").map(|v| v.to_string()).unwrap_or_default();
            let by = b.get("year").map(|v| v.to_string()).unwrap_or_default();
            by.cmp(&ay)
        })
    });
    courses
}
