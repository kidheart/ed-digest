const PROVIDERS = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com',
    models: ['deepseek-v4-pro', 'deepseek-v4-flash'],
    recommendedModel: 'deepseek-v4-pro',
    priceHint: '默认 V4 Pro',
    supportsModelDiscovery: true,
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    protocol: 'openai',
    baseUrl: 'https://api.minimaxi.com/v1',
    models: ['MiniMax-M2.7', 'MiniMax-M2.7-highspeed', 'MiniMax-M2.5'],
    recommendedModel: 'MiniMax-M2.7',
    priceHint: '高性价比',
  },
  {
    id: 'qwen',
    name: '通义千问（阿里云百炼）',
    protocol: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-plus', 'qwen-turbo', 'qwen3.7-plus'],
    recommendedModel: 'qwen-plus',
    priceHint: '低价',
  },
  {
    id: 'moonshot',
    name: 'Kimi / Moonshot',
    protocol: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1',
    models: ['kimi-k2.5', 'moonshot-v1-32k', 'moonshot-v1-128k'],
    recommendedModel: 'kimi-k2.5',
    priceHint: '长文本',
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    protocol: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4.5-flash', 'glm-4.5-air', 'glm-4-flash'],
    recommendedModel: 'glm-4.5-flash',
    priceHint: '低价',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter（聚合平台）',
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['deepseek/deepseek-v4-flash', 'google/gemini-3.5-flash-lite', 'anthropic/claude-haiku-4.5'],
    recommendedModel: 'deepseek/deepseek-v4-flash',
    priceHint: '可选数百种模型',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-5-mini', 'gpt-5-nano'],
    recommendedModel: 'gpt-5-mini',
    priceHint: '稳定',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    models: ['claude-haiku-4-5-20251001', 'claude-sonnet-5'],
    recommendedModel: 'claude-haiku-4-5-20251001',
    priceHint: 'Haiku 更便宜',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    models: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
    recommendedModel: 'gemini-3.5-flash-lite',
    priceHint: 'Flash-Lite 低价',
  },
  {
    id: 'ollama',
    name: 'Ollama（本地模型）',
    protocol: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    models: ['qwen3:8b', 'gpt-oss:20b', 'llama3.2'],
    recommendedModel: 'qwen3:8b',
    priceHint: '免费、本地运行',
    apiKeyOptional: true,
  },
  {
    id: 'custom',
    name: '自定义 OpenAI 兼容接口',
    protocol: 'openai',
    baseUrl: '',
    models: [],
    recommendedModel: '',
    priceHint: '兼容其他服务',
  },
];

function listProviders() {
  return PROVIDERS.map((provider) => ({ ...provider }));
}

function getProvider(id) {
  return PROVIDERS.find((provider) => provider.id === id) || PROVIDERS[0];
}

function normalizeAiConfig(ai = {}) {
  const provider = getProvider(ai.providerId || 'deepseek');
  return {
    providerId: provider.id,
    protocol: provider.protocol,
    baseUrl: (ai.baseUrl || provider.baseUrl).replace(/\/+$/, ''),
    model: ai.model || provider.recommendedModel,
  };
}

module.exports = { PROVIDERS, listProviders, getProvider, normalizeAiConfig };
