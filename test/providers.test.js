const test = require('node:test');
const assert = require('node:assert/strict');
const { listProviders, normalizeAiConfig } = require('../src/providers');

test('provider registry includes popular, local and custom options', () => {
  const ids = listProviders().map((provider) => provider.id);
  for (const id of ['deepseek', 'minimax', 'qwen', 'moonshot', 'zhipu', 'openrouter', 'openai', 'anthropic', 'gemini', 'ollama', 'custom']) {
    assert.ok(ids.includes(id), `missing provider ${id}`);
  }
});

test('provider defaults stay internally consistent', () => {
  const deepseek = normalizeAiConfig({ providerId: 'deepseek' });
  assert.equal(deepseek.model, 'deepseek-v4-pro');
  assert.equal(deepseek.baseUrl, 'https://api.deepseek.com');
});
