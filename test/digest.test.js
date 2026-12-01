const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeCourses,
  signature,
  enrichThreadSummaries,
  renderStructuredMarkdown,
  extractDelta,
  extractDeltaFromHashes,
  textLineHashes,
  scanEdCourses,
} = require('../src/digest');
const { derivePriority } = require('../src/priorities');
const { actionToIcs } = require('../src/calendar');

test('course scan keeps archived courses so the user can choose', () => {
  const result = normalizeCourses({
    courses: [
      { course: { id: 1, code: 'OLD101', name: 'Past course', status: 'archived' } },
      { course: { id: 2, code: 'NEW202', name: 'Current course', status: 'active' } },
    ],
  });
  assert.equal(result.length, 2);
  assert.equal(result[0].id, 2);
  assert.equal(result[1].status, 'archived');
});

test('course scan detects the Ed region without asking the user', async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).startsWith('https://us.edstem.org/api/')) {
      return {
        ok: true,
        json: async () => ({
          user: { id: 9, name: 'Test Student' },
          courses: [{ course: { id: 2, code: 'FIT0000', status: 'active' } }],
        }),
      };
    }
    return {
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    };
  };

  try {
    const result = await scanEdCourses('test-token');
    assert.equal(result.region, 'us');
    assert.equal(result.courses.length, 1);
    assert.match(calls[0], /^https:\/\/edstem\.org\/api\//);
    assert.match(calls[1], /^https:\/\/us\.edstem\.org\/api\//);
  } finally {
    global.fetch = originalFetch;
  }
});

test('activity signature changes for replies and updated timestamps', () => {
  const base = { created_at: 'a', updated_at: 'b', reply_count: 1, comment_count: 2, is_answered: false };
  assert.notEqual(signature(base), signature({ ...base, reply_count: 2 }));
  assert.notEqual(signature(base), signature({ ...base, updated_at: 'c' }));
});

test('structured digest keeps one summary and exact links for every thread', () => {
  const records = [
    {
      id: 10,
      number: 101,
      title: 'Assignment clarification',
      text: '正文: The deadline moved to Friday.',
      links: ['https://example.edu/spec?week=3&view=full'],
      sourceUrl: 'https://edstem.org/au/courses/1/discussion/10',
      isAnswered: true,
      isPinned: false,
    },
    {
      id: 11,
      number: 102,
      title: 'Lab question',
      text: '正文: Is the lab recorded?',
      links: [],
      sourceUrl: 'https://edstem.org/au/courses/1/discussion/11',
      isAnswered: false,
      isPinned: false,
    },
  ];
  const structured = {
    threads: [{
      number: 101,
      oneLine: '作业截止时间已调整到星期五。',
      category: 'assessment',
      details: ['以教学团队最新说明为准。'],
    }],
    categorySummaries: { assessment: '本次更新涉及截止时间。' },
    overallSummary: '先确认作业新截止时间，并继续等待实验录像答复。',
  };
  const threadSummaries = enrichThreadSummaries(records, structured);
  assert.equal(threadSummaries.length, 2);
  assert.equal(threadSummaries[1].number, 102);
  const markdown = renderStructuredMarkdown({
    courseName: 'FIT0000',
    threadSummaries,
    categorySummaries: structured.categorySummaries,
    overallSummary: structured.overallSummary,
  });
  assert.match(markdown, /https:\/\/example\.edu\/spec\?week=3&view=full/);
  assert.ok(markdown.indexOf('逐帖一句话摘要') < markdown.indexOf('课程更新总览'));
});

test('priority fallback demotes welcomes and promotes imminent actions', () => {
  assert.equal(derivePriority({ title: 'Welcome to FIT0000' }), 'low');
  assert.equal(derivePriority({ title: 'Quiz deadline tomorrow' }), 'urgent');
  assert.equal(derivePriority({ title: 'Assignment rubric', category: 'assessment' }), 'important');
});

test('incremental extraction keeps only newly added thread lines', () => {
  const previous = 'Title\nStudent: Is this recorded?';
  const current = `${previous}\nStaff: Yes, the recording will be uploaded Friday.`;
  assert.equal(extractDelta(previous, current), 'Staff: Yes, the recording will be uploaded Friday.');
  assert.equal(
    extractDeltaFromHashes(textLineHashes(previous), current),
    'Staff: Yes, the recording will be uploaded Friday.',
  );
});

test('calendar export requires an exact date and preserves the source link', () => {
  const ics = actionToIcs(
    { id: '1-1', title: 'Submit assignment', dueAt: '2026-08-01T10:00:00+10:00', details: 'Upload the PDF.' },
    { courseId: 1, threadId: 2, courseCode: 'FIT0000', sourceUrl: 'https://example.edu/thread/2' },
  );
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /https:\/\/example\.edu\/thread\/2/);
  assert.throws(() => actionToIcs({ title: 'No date', dueAt: '' }), /准确日期/);
});
