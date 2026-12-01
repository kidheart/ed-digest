const { getProvider, normalizeAiConfig } = require('./providers');
const { derivePriority, normalizePriority } = require('./priorities');

const LANGUAGE_NAMES = {
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  en: 'English',
  ms: 'Bahasa Melayu',
  ja: '日本語',
  ko: '한국어',
};

const DIGEST_CATEGORIES = [
  'announcement',
  'assessment',
  'qa',
  'unresolved',
  'resources',
  'other',
];
const SOURCE_LEVELS = ['staff', 'accepted', 'peer', 'unresolved', 'mixed'];
const ACTION_KINDS = ['deadline', 'assessment', 'class-change', 'setup', 'follow-up', 'other'];

function usageRecord(inputTokens = 0, outputTokens = 0) {
  return {
    inputTokens: Number(inputTokens) || 0,
    outputTokens: Number(outputTokens) || 0,
  };
}

function addUsage(target, usage = {}) {
  target.inputTokens += Number(usage.inputTokens) || 0;
  target.outputTokens += Number(usage.outputTokens) || 0;
  target.requests += 1;
}

function systemPrompt(summaryLanguage = 'zh-CN') {
  const language = LANGUAGE_NAMES[summaryLanguage] || summaryLanguage || '简体中文';
  return `You are a university course-forum digest assistant.
OUTPUT LANGUAGE: ${language}. Every natural-language field MUST be written in ${language}, translating from the posts' original language when they differ. The posts are usually in English — do NOT copy their language; always translate into ${language}. The ONLY exception is "evidence.quote", which must stay an exact copy of the original text.
Read every supplied Ed Discussion post and reply.

Return ONLY one valid JSON object, with this exact shape:
{
  "threads": [
    {
      "number": 123,
      "oneLine": "Exactly one concise sentence that captures the whole thread.",
      "category": "announcement|assessment|qa|unresolved|resources|other",
      "priority": "urgent|important|normal|low",
      "priorityReason": "One short reason for this priority",
      "changeSummary": "What changed since the previous digest, or empty string for a new thread",
      "sourceLevel": "staff|accepted|peer|unresolved|mixed",
      "evidence": [{"quote":"A short exact quote copied from the supplied content","authorRole":"staff|student|unknown"}],
      "actions": [{"title":"A concrete user action","dueAt":"ISO 8601 date/time or empty string","kind":"deadline|assessment|class-change|setup|follow-up|other","details":"One short instruction"}],
      "details": ["Zero to four concrete facts, decisions, deadlines, procedures or staff clarifications"]
    }
  ],
  "categorySummaries": {
    "announcement": "Short synthesis or empty string",
    "assessment": "Short synthesis or empty string",
    "qa": "Short synthesis or empty string",
    "unresolved": "Short synthesis or empty string",
    "resources": "Short synthesis or empty string",
    "other": "Short synthesis or empty string"
  },
  "overallSummary": "A final synthesis of the most important changes and actions."
}

Rules:
1. Include every supplied thread exactly once, matched by its numeric thread number.
2. oneLine must be one sentence, not a title and not a paragraph.
3. Keep staff announcements, official clarifications, assessments, deadlines, grading and required actions exact.
4. Turn discussions into question → answer/conclusion knowledge; use unresolved when no reliable answer exists.
5. Extract useful procedures or experience even from leave requests and informal posts.
6. Do not reproduce, shorten, translate or invent URLs. The application preserves source URLs separately.
7. Do not merge courses, omit threads or invent facts.
8. Priority means:
   - urgent: a required action or a changed deadline, exam, class or submission that needs attention now.
   - important: assessment information, official staff decisions, confirmed corrections or unresolved blockers.
   - normal: useful Q&A, procedures, resources or experience with no immediate action.
   - low: generic welcomes, introductions, social-only posts or duplicates with no useful action.
   A welcome post is low unless it contains a concrete required action, deadline or course change.
9. priorityReason must be concrete and brief; never inflate importance just because a post is pinned.
10. changeSummary describes only information added or changed since previousContent/previousSummary. For a new thread use an empty string.
11. sourceLevel is staff for official teaching-team statements, accepted for a confirmed answer, peer for student experience, unresolved when no reliable answer exists, and mixed when conclusions combine sources.
12. Every evidence quote must be copied exactly from supplied content and be no longer than 160 characters. Use zero to three quotes.
13. actions contain only concrete things the student can do. Do not invent dates. Keep dueAt empty when no exact date/time is stated.
14. LANGUAGE CHECK before you answer: oneLine, priorityReason, changeSummary, details, actions.title, actions.details, categorySummaries and overallSummary must all be in ${language}. If any of them is in another language, translate it into ${language} first. Only evidence.quote keeps the original wording.`;
}

function extractJson(text) {
  const trimmed = String(text || '').trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    return JSON.parse(unfenced);
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(unfenced.slice(start, end + 1));
    throw new Error('模型没有返回可解析的结构化摘要');
  }
}

function chunksByCharacters(records, maxCharacters = 45000) {
  const chunks = [];
  let current = [];
  let currentLength = 0;
  for (const record of records) {
    const length = record.text.length + 500;
    if (current.length && currentLength + length > maxCharacters) {
      chunks.push(current);
      current = [];
      currentLength = 0;
    }
    current.push(record);
    currentLength += length;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

function fallbackOneLine(record) {
  const body = record.text
    .replace(/^【帖子[^]*?正文:\s*/u, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return body || record.title || `帖子 #${record.number} 有更新`;
}

function normalizeStructuredBatch(batch, parsed) {
  const byNumber = new Map(
    (parsed.threads || []).map((item) => [String(item.number), item]),
  );
  const threads = batch.map((record) => {
    const item = byNumber.get(String(record.number)) || {};
    const category = DIGEST_CATEGORIES.includes(item.category) ? item.category : 'other';
    const fallbackPriority = derivePriority({ ...record, category });
    const evidence = Array.isArray(item.evidence)
      ? item.evidence.map((entry) => ({
        quote: String(entry?.quote || '').trim().slice(0, 160),
        authorRole: ['staff', 'student', 'unknown'].includes(entry?.authorRole) ? entry.authorRole : 'unknown',
      })).filter((entry) => entry.quote && record.text.includes(entry.quote)).slice(0, 3)
      : [];
    const actions = Array.isArray(item.actions)
      ? item.actions.map((action, index) => {
        const rawDueAt = String(action?.dueAt || '').trim().slice(0, 80);
        return {
          id: `${record.number}-${index + 1}`,
          title: String(action?.title || '').trim().slice(0, 160),
          dueAt: rawDueAt && !Number.isNaN(new Date(rawDueAt).getTime()) ? rawDueAt : '',
          kind: ACTION_KINDS.includes(action?.kind) ? action.kind : 'other',
          details: String(action?.details || '').trim().slice(0, 280),
        };
      }).filter((action) => action.title).slice(0, 5)
      : [];
    return {
      number: record.number,
      oneLine: String(item.oneLine || fallbackOneLine(record)).trim(),
      category,
      priority: normalizePriority(item.priority, fallbackPriority),
      priorityReason: String(item.priorityReason || '').trim().slice(0, 120),
      changeSummary: String(item.changeSummary || '').trim().slice(0, 360),
      sourceLevel: SOURCE_LEVELS.includes(item.sourceLevel)
        ? item.sourceLevel
        : (record.text.includes('【教学人员:') ? 'staff' : record.isAnswered ? 'accepted' : 'unresolved'),
      evidence,
      actions,
      details: Array.isArray(item.details)
        ? item.details.map((detail) => String(detail).trim()).filter(Boolean).slice(0, 4)
        : [],
    };
  });
  const categorySummaries = {};
  for (const category of DIGEST_CATEGORIES) {
    categorySummaries[category] = String(parsed.categorySummaries?.[category] || '').trim();
  }
  return {
    threads,
    categorySummaries,
    overallSummary: String(parsed.overallSummary || '').trim(),
  };
}

async function requestOpenAiCompatible(ai, apiKey, messages, maxTokens) {
  if (!ai.baseUrl) throw new Error('请填写 API Base URL');
  const headers = { 'content-type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  if (ai.providerId === 'openrouter') {
    headers['HTTP-Referer'] = 'https://ed-digest.local';
    headers['X-Title'] = 'Ed Digest';
  }

  const body = {
    model: ai.model,
    max_tokens: maxTokens,
    messages,
  };
  // V4 Pro defaults to thinking mode. A course digest and a connection test are
  // extraction tasks, so non-thinking mode is faster and uses fewer output tokens.
  if (ai.providerId === 'deepseek') body.thinking = { type: 'disabled' };

  const res = await fetch(`${ai.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${getProvider(ai.providerId).name} API ${res.status}: ${body.slice(0, 400)}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  const text = Array.isArray(content) ? content.map((part) => part.text || '').join('') : content;
  if (!content) throw new Error('模型返回了空内容');
  return {
    text,
    usage: usageRecord(data.usage?.prompt_tokens, data.usage?.completion_tokens),
  };
}

async function requestAnthropic(ai, apiKey, messages, maxTokens) {
  const system = messages.find((message) => message.role === 'system')?.content || '';
  const conversation = messages.filter((message) => message.role !== 'system');
  const res = await fetch(`${ai.baseUrl}/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: ai.model,
      max_tokens: maxTokens,
      system,
      messages: conversation,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Anthropic API ${res.status}: ${body.slice(0, 400)}`);
  }
  const data = await res.json();
  const text = (data.content || []).filter((part) => part.type === 'text').map((part) => part.text).join('\n');
  if (!text) throw new Error('模型返回了空内容');
  return {
    text,
    usage: usageRecord(data.usage?.input_tokens, data.usage?.output_tokens),
  };
}

async function requestGemini(ai, apiKey, messages, maxTokens) {
  const systemInstruction = messages.find((message) => message.role === 'system')?.content || '';
  const userText = messages.filter((message) => message.role !== 'system').map((message) => message.content).join('\n\n');
  const url = `${ai.baseUrl}/models/${encodeURIComponent(ai.model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: { maxOutputTokens: maxTokens },
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gemini API ${res.status}: ${body.slice(0, 400)}`);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
  if (!text) throw new Error('模型返回了空内容');
  return {
    text,
    usage: usageRecord(
      data.usageMetadata?.promptTokenCount,
      data.usageMetadata?.candidatesTokenCount,
    ),
  };
}

async function generate(aiConfig, apiKey, messages, maxTokens = 4000) {
  const ai = normalizeAiConfig(aiConfig);
  if (!ai.model) throw new Error('请填写模型名称');
  const provider = getProvider(ai.providerId);
  if (!apiKey && !provider.apiKeyOptional) throw new Error(`请填写 ${provider.name} API Key`);
  if (ai.protocol === 'anthropic') return requestAnthropic(ai, apiKey, messages, maxTokens);
  if (ai.protocol === 'gemini') return requestGemini(ai, apiKey, messages, maxTokens);
  return requestOpenAiCompatible(ai, apiKey, messages, maxTokens);
}

async function summarizeCourse(ai, apiKey, courseName, threadRecords, summaryLanguage) {
  const chunks = chunksByCharacters(threadRecords);
  const batches = [];
  const usage = { inputTokens: 0, outputTokens: 0, requests: 0 };
  for (const chunk of chunks) {
    const payload = chunk.map((record) => ({
      number: record.number,
      title: record.title,
      type: record.type,
      existingCategory: record.category,
      isAnswered: record.isAnswered,
      isPinned: record.isPinned,
      previousSummary: record.previousSummary || '',
      previousContent: record.previousText || '',
      changedSinceLastDigest: record.deltaText || '',
      content: record.text,
    }));
    const generated = await generate(ai, apiKey, [
      { role: 'system', content: systemPrompt(summaryLanguage) },
      {
        role: 'user',
        content: `Course: ${courseName}\n\nThreads in this batch:\n${JSON.stringify(payload)}\n\nReminder: write every summary field in ${LANGUAGE_NAMES[summaryLanguage] || summaryLanguage || '简体中文'} (translate from English where needed); only evidence.quote keeps the original wording.`,
      },
    ], 7000);
    addUsage(usage, generated.usage);
    const text = generated.text;
    let parsed;
    try {
      parsed = extractJson(text);
    } catch {
      parsed = {
        threads: [],
        categorySummaries: {},
        overallSummary: String(text || '').trim().slice(0, 2000),
      };
    }
    batches.push(normalizeStructuredBatch(chunk, parsed));
  }

  const threads = batches.flatMap((batch) => batch.threads);
  let overallSummary = batches.map((batch) => batch.overallSummary).filter(Boolean).join(' ');
  const categorySummaries = {};
  for (const category of DIGEST_CATEGORIES) {
    categorySummaries[category] = batches
      .map((batch) => batch.categorySummaries[category])
      .filter(Boolean)
      .join(' ');
  }

  if (batches.length > 1) {
    const language = LANGUAGE_NAMES[summaryLanguage] || summaryLanguage || '简体中文';
    const compact = threads.map(({ number, oneLine, category, priority }) => ({ number, oneLine, category, priority }));
    const generated = await generate(ai, apiKey, [
      {
        role: 'system',
        content: `Write every output string in ${language}, translating when the input is in another language. Return only JSON: {"overallSummary":"...", "categorySummaries":{${DIGEST_CATEGORIES.map((item) => `"${item}":"..."`).join(',')}}}. Do not add facts.`,
      },
      {
        role: 'user',
        content: `Course: ${courseName}\nThread summaries:\n${JSON.stringify(compact)}`,
      },
    ], 2500);
    addUsage(usage, generated.usage);
    const text = generated.text;
    const rollup = extractJson(text);
    overallSummary = String(rollup.overallSummary || overallSummary).trim();
    for (const category of DIGEST_CATEGORIES) {
      categorySummaries[category] = String(
        rollup.categorySummaries?.[category] || categorySummaries[category],
      ).trim();
    }
  }

  return {
    threads,
    categorySummaries,
    overallSummary,
    aiUsage: {
      ...usage,
      providerId: normalizeAiConfig(ai).providerId,
      model: normalizeAiConfig(ai).model,
    },
  };
}

async function testProvider(ai, apiKey) {
  let testedAi = normalizeAiConfig(ai);
  let availableModels = [];

  if (testedAi.providerId === 'deepseek') {
    const res = await fetch(`${testedAi.baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`DeepSeek 模型检查失败（${res.status}）：${body.slice(0, 300)}`);
    }
    const data = await res.json();
    availableModels = (data.data || []).map((model) => model.id).filter(Boolean);
    const preferred = ['deepseek-v4-pro', testedAi.model, 'deepseek-v4-flash'];
    const selectedModel = preferred.find((model) => availableModels.includes(model));
    if (!selectedModel) {
      throw new Error(`此 Key 没有可用的 DeepSeek V4 模型。接口返回：${availableModels.join('、') || '空列表'}`);
    }
    testedAi = { ...testedAi, model: selectedModel };
  }

  const generated = await generate(testedAi, apiKey, [
    { role: 'system', content: 'You are a connection test. Follow the user exactly.' },
    { role: 'user', content: 'Reply with exactly: OK' },
  ], 16);
  return {
    ok: true,
    response: generated.text.trim().slice(0, 80),
    selectedModel: testedAi.model,
    availableModels,
  };
}

async function answerKnowledge(ai, apiKey, query, results, summaryLanguage = 'zh-CN') {
  const language = LANGUAGE_NAMES[summaryLanguage] || summaryLanguage || '简体中文';
  const sources = (results || []).slice(0, 20).map((item, index) => ({
    sourceId: index + 1,
    course: item.courseCode || item.courseName,
    threadNumber: item.thread?.number,
    title: item.thread?.title,
    summary: item.thread?.oneLine,
    change: item.thread?.changeSummary,
    details: item.thread?.details || [],
    evidence: item.thread?.evidence || [],
    sourceUrl: item.thread?.sourceUrl,
  }));
  const generated = await generate(ai, apiKey, [
    {
      role: 'system',
      content: `Answer in ${language}, translating when the sources are in another language. Use only the supplied course-forum sources. If the sources do not answer the question, say so clearly. Return only JSON: {"answer":"...", "sourceIds":[1,2], "confidence":"high|medium|low"}. Never invent a policy, deadline, staff statement or URL.`,
    },
    {
      role: 'user',
      content: `Question: ${query}\n\nSources:\n${JSON.stringify(sources)}`,
    },
  ], 1800);
  const parsed = extractJson(generated.text);
  const sourceIds = Array.isArray(parsed.sourceIds)
    ? parsed.sourceIds.map(Number).filter((id) => id >= 1 && id <= sources.length)
    : [];
  return {
    answer: String(parsed.answer || '').trim(),
    confidence: ['high', 'medium', 'low'].includes(parsed.confidence) ? parsed.confidence : 'low',
    sources: sourceIds.map((id) => sources[id - 1]),
    aiUsage: {
      ...generated.usage,
      requests: 1,
      providerId: normalizeAiConfig(ai).providerId,
      model: normalizeAiConfig(ai).model,
    },
  };
}

module.exports = {
  summarizeCourse,
  testProvider,
  generate,
  extractJson,
  chunksByCharacters,
  normalizeStructuredBatch,
  answerKnowledge,
  DIGEST_CATEGORIES,
  LANGUAGE_NAMES,
};
