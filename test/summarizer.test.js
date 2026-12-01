const test = require('node:test');
const assert = require('node:assert/strict');
const { testProvider, summarizeCourse, answerKnowledge } = require('../src/summarizer');

test('DeepSeek connection test discovers and uses V4 Pro', async (t) => {
  const requests = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options = {}) => {
    requests.push({ url, options });
    if (url.endsWith('/models')) {
      return new Response(JSON.stringify({
        object: 'list',
        data: [
          { id: 'deepseek-v4-flash', object: 'model' },
          { id: 'deepseek-v4-pro', object: 'model' },
        ],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { content: 'OK' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  t.after(() => { global.fetch = originalFetch; });

  const result = await testProvider({
    providerId: 'deepseek',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-v4-flash',
  }, 'test-key');

  assert.equal(result.ok, true);
  assert.equal(result.selectedModel, 'deepseek-v4-pro');
  assert.equal(requests.length, 2);
  const body = JSON.parse(requests[1].options.body);
  assert.equal(body.model, 'deepseek-v4-pro');
  assert.deepEqual(body.thinking, { type: 'disabled' });
});

test('course summarizer returns a record for every supplied thread', async (t) => {
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({
    choices: [{
      message: {
        content: JSON.stringify({
          threads: [{
            number: 1,
            oneLine: '第一条帖子的一句话总结。',
            category: 'announcement',
            priority: 'important',
            priorityReason: '教学团队发布了需要留意的新安排。',
            sourceLevel: 'staff',
            evidence: [
              { quote: 'New arrangement.', authorRole: 'staff' },
              { quote: 'This quote was invented.', authorRole: 'staff' },
            ],
            actions: [{ title: 'Check the new arrangement', dueAt: '', kind: 'follow-up', details: 'Read the announcement.' }],
            details: ['教学团队发布了新安排。'],
          }],
          categorySummaries: { announcement: '出现一项新安排。' },
          overallSummary: '需要留意新安排。',
        }),
      },
    }],
  }), { status: 200, headers: { 'content-type': 'application/json' } });
  t.after(() => { global.fetch = originalFetch; });

  const result = await summarizeCourse(
    { providerId: 'deepseek', model: 'deepseek-v4-pro' },
    'test-key',
    'FIT0000',
    [
      { number: 1, title: 'Notice', type: 'post', category: 'General', text: 'New arrangement.' },
      { number: 2, title: 'Question', type: 'question', category: 'Q&A', text: 'Is it recorded?' },
    ],
    'zh-CN',
  );

  assert.equal(result.threads.length, 2);
  assert.equal(result.threads[0].oneLine, '第一条帖子的一句话总结。');
  assert.equal(result.threads[0].priority, 'important');
  assert.equal(result.threads[0].evidence.length, 1);
  assert.equal(result.threads[0].actions[0].id, '1-1');
  assert.equal(result.aiUsage.requests, 1);
  assert.equal(result.threads[1].number, 2);
  assert.ok(result.threads[1].oneLine);
});

test('knowledge answers return only selected course sources', async (t) => {
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({
    choices: [{
      message: {
        content: JSON.stringify({
          answer: '迟交政策尚未在现有来源中确认。',
          sourceIds: [1, 99],
          confidence: 'low',
        }),
      },
    }],
    usage: { prompt_tokens: 120, completion_tokens: 20 },
  }), { status: 200, headers: { 'content-type': 'application/json' } });
  t.after(() => { global.fetch = originalFetch; });

  const result = await answerKnowledge(
    { providerId: 'deepseek', model: 'deepseek-v4-pro' },
    'test-key',
    '允许迟交吗？',
    [{
      courseCode: 'FIT0000',
      thread: {
        number: 9,
        title: 'Submission',
        oneLine: 'No late policy was stated.',
        sourceUrl: 'https://example.edu/thread/9',
      },
    }],
    'zh-CN',
  );
  assert.equal(result.sources.length, 1);
  assert.equal(result.aiUsage.inputTokens, 120);
});
