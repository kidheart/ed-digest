use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Provider {
    pub id: String,
    pub name: String,
    pub protocol: String,
    pub base_url: String,
    pub models: Vec<String>,
    pub recommended_model: String,
    pub price_hint: String,
    #[serde(default)]
    pub supports_model_discovery: bool,
    #[serde(default)]
    pub api_key_optional: bool,
}

fn providers() -> Vec<Provider> {
    vec![
        Provider {
            id: "deepseek".into(),
            name: "DeepSeek".into(),
            protocol: "openai".into(),
            base_url: "https://api.deepseek.com".into(),
            models: vec!["deepseek-v4-pro".into(), "deepseek-v4-flash".into()],
            recommended_model: "deepseek-v4-pro".into(),
            price_hint: "默认 V4 Pro".into(),
            supports_model_discovery: true,
            api_key_optional: false,
        },
        Provider {
            id: "minimax".into(),
            name: "MiniMax".into(),
            protocol: "openai".into(),
            base_url: "https://api.minimaxi.com/v1".into(),
            models: vec!["MiniMax-M2.7".into(), "MiniMax-M2.7-highspeed".into(), "MiniMax-M2.5".into()],
            recommended_model: "MiniMax-M2.7".into(),
            price_hint: "高性价比".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "qwen".into(),
            name: "通义千问（阿里云百炼）".into(),
            protocol: "openai".into(),
            base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1".into(),
            models: vec!["qwen-plus".into(), "qwen-turbo".into(), "qwen3.7-plus".into()],
            recommended_model: "qwen-plus".into(),
            price_hint: "低价".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "moonshot".into(),
            name: "Kimi / Moonshot".into(),
            protocol: "openai".into(),
            base_url: "https://api.moonshot.cn/v1".into(),
            models: vec!["kimi-k2.5".into(), "moonshot-v1-32k".into(), "moonshot-v1-128k".into()],
            recommended_model: "kimi-k2.5".into(),
            price_hint: "长文本".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "zhipu".into(),
            name: "智谱 GLM".into(),
            protocol: "openai".into(),
            base_url: "https://open.bigmodel.cn/api/paas/v4".into(),
            models: vec!["glm-4.5-flash".into(), "glm-4.5-air".into(), "glm-4-flash".into()],
            recommended_model: "glm-4.5-flash".into(),
            price_hint: "低价".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "openrouter".into(),
            name: "OpenRouter（聚合平台）".into(),
            protocol: "openai".into(),
            base_url: "https://openrouter.ai/api/v1".into(),
            models: vec![
                "deepseek/deepseek-v4-flash".into(),
                "google/gemini-3.5-flash-lite".into(),
                "anthropic/claude-haiku-4.5".into(),
            ],
            recommended_model: "deepseek/deepseek-v4-flash".into(),
            price_hint: "可选数百种模型".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "openai".into(),
            name: "OpenAI".into(),
            protocol: "openai".into(),
            base_url: "https://api.openai.com/v1".into(),
            models: vec!["gpt-5-mini".into(), "gpt-5-nano".into()],
            recommended_model: "gpt-5-mini".into(),
            price_hint: "稳定".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "anthropic".into(),
            name: "Anthropic Claude".into(),
            protocol: "anthropic".into(),
            base_url: "https://api.anthropic.com/v1".into(),
            models: vec!["claude-haiku-4-5-20251001".into(), "claude-sonnet-5".into()],
            recommended_model: "claude-haiku-4-5-20251001".into(),
            price_hint: "Haiku 更便宜".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "gemini".into(),
            name: "Google Gemini".into(),
            protocol: "gemini".into(),
            base_url: "https://generativelanguage.googleapis.com/v1beta".into(),
            models: vec!["gemini-3.5-flash-lite".into(), "gemini-3.6-flash".into()],
            recommended_model: "gemini-3.5-flash-lite".into(),
            price_hint: "Flash-Lite 低价".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
        Provider {
            id: "ollama".into(),
            name: "Ollama（本地模型）".into(),
            protocol: "openai".into(),
            base_url: "http://127.0.0.1:11434/v1".into(),
            models: vec!["qwen3:8b".into(), "gpt-oss:20b".into(), "llama3.2".into()],
            recommended_model: "qwen3:8b".into(),
            price_hint: "免费、本地运行".into(),
            supports_model_discovery: false,
            api_key_optional: true,
        },
        Provider {
            id: "custom".into(),
            name: "自定义 OpenAI 兼容接口".into(),
            protocol: "openai".into(),
            base_url: String::new(),
            models: vec![],
            recommended_model: String::new(),
            price_hint: "兼容其他服务".into(),
            supports_model_discovery: false,
            api_key_optional: false,
        },
    ]
}

pub fn list_providers() -> Vec<Provider> {
    providers()
}

pub fn get_provider(id: &str) -> Provider {
    providers()
        .into_iter()
        .find(|p| p.id == id)
        .unwrap_or_else(|| providers().into_iter().next().unwrap())
}

pub fn normalize_ai_config(ai: &Value) -> Value {
    let provider_id = ai
        .get("providerId")
        .and_then(|v| v.as_str())
        .unwrap_or("deepseek");
    let provider = get_provider(provider_id);
    let base_url = ai
        .get("baseUrl")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .unwrap_or(&provider.base_url)
        .trim_end_matches('/')
        .to_string();
    let model = ai
        .get("model")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .unwrap_or(&provider.recommended_model)
        .to_string();
    json!({
        "providerId": provider.id,
        "protocol": provider.protocol,
        "baseUrl": base_url,
        "model": model,
    })
}
