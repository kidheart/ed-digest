const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/store');

const safeStorage = {
  isEncryptionAvailable: () => true,
  encryptString: (value) => Buffer.from(`encrypted:${value}`),
  decryptString: (buffer) => buffer.toString().replace(/^encrypted:/, ''),
};

test('settings encrypt credentials and preserve product choices', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  const settings = store.getSettings();
  settings.edToken = 'ed-secret';
  settings.aiApiKey = 'ai-secret';
  settings.onboardingComplete = true;
  settings.selectedCourseIds = ['42'];
  store.saveSettings(settings);

  const raw = fs.readFileSync(path.join(dir, 'settings.json'), 'utf8');
  assert.equal(raw.includes('ed-secret'), false);
  assert.equal(raw.includes('ai-secret'), false);

  const restored = store.getSettings();
  assert.equal(restored.edToken, 'ed-secret');
  assert.equal(restored.aiApiKey, 'ai-secret');
  assert.deepEqual(restored.selectedCourseIds, ['42']);
});

test('digests are filterable per course', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  const settings = store.getSettings();
  settings.selectedCourseIds = ['1', '2'];
  store.saveSettings(settings);
  store.saveDigests([
    { id: 'one', courseId: 1, createdAt: '2026-01-01', markdown: 'A', updatedThreads: 1 },
    { id: 'two', courseId: 2, createdAt: '2026-01-02', markdown: 'B', updatedThreads: 2 },
  ]);
  assert.equal(store.listDigests(1).length, 1);
  assert.equal(store.listDigests(2)[0].id, 'two');
});

test('untracked courses are soft-hidden but digests stay on disk', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  const settings = store.getSettings();
  settings.selectedCourseIds = ['1', '2'];
  settings.selectedCourses = [
    { id: 1, code: 'A', name: 'Alpha' },
    { id: 2, code: 'B', name: 'Beta' },
  ];
  store.saveSettings(settings);
  const createdAt = new Date().toISOString();
  store.saveDigests([
    {
      id: 'keep',
      courseId: 1,
      courseCode: 'A',
      createdAt,
      threadSummaries: [{ id: 10, number: 1, title: 'Keep me', priority: 'important', oneLine: 'Still tracked' }],
    },
    {
      id: 'hide',
      courseId: 2,
      courseCode: 'B',
      createdAt,
      threadSummaries: [{
        id: 20,
        number: 2,
        title: 'Hide me',
        priority: 'urgent',
        oneLine: 'Should vanish from feeds',
        actions: [{ id: '20-1', title: 'Do homework', details: 'Tonight' }],
      }],
    },
  ]);

  assert.equal(store.listDigests().length, 2);
  assert.equal(store.listPriorityFeed().items.length, 2);
  assert.equal(store.listActions().length, 1);

  settings.selectedCourseIds = ['1'];
  settings.selectedCourses = [{ id: 1, code: 'A', name: 'Alpha' }];
  store.saveSettings(settings);

  assert.deepEqual(store.listDigests().map((item) => item.id), ['keep']);
  assert.equal(store.listDigests(2).length, 0);
  assert.deepEqual(store.listPriorityFeed().items.map((item) => item.thread.id), [10]);
  assert.equal(store.listActions().length, 0);
  assert.equal(store.searchKnowledge('Hide').length, 0);
  assert.equal(store.searchKnowledge('Keep').length, 1);
  assert.equal(store.getDigest('hide')?.courseId, 2);
  assert.ok(fs.existsSync(path.join(dir, 'digests', 'hide.json')));

  settings.selectedCourseIds = ['1', '2'];
  settings.selectedCourses = [
    { id: 1, code: 'A', name: 'Alpha' },
    { id: 2, code: 'B', name: 'Beta' },
  ];
  store.saveSettings(settings);
  assert.equal(store.listDigests(2)[0].id, 'hide');
  assert.equal(store.listPriorityFeed().items.some((item) => item.thread.id === 20), true);
});

test('ignored threads persist and can be restored', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  store.getSettings();
  const ignored = store.ignoreThread({
    courseId: 42,
    threadId: 99,
    number: 8,
    title: 'Welcome to the course',
    courseCode: 'FIT0000',
  });
  assert.equal(ignored[0].key, '42:99');
  assert.equal(store.getSettings().ignoredThreads[0].title, 'Welcome to the course');
  assert.deepEqual(store.restoreThread('42:99'), []);
});

test('priority feed ranks, deduplicates and excludes ignored threads', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  const settings = store.getSettings();
  settings.selectedCourseIds = ['1'];
  store.saveSettings(settings);
  const createdAt = new Date().toISOString();
  store.saveDigests([{
    id: 'feed',
    courseId: 1,
    courseCode: 'FIT0000',
    createdAt,
    threadSummaries: [
      { id: 10, number: 1, title: 'Welcome to class', priority: 'low' },
      { id: 11, number: 2, title: 'Exam moved tomorrow', priority: 'urgent' },
    ],
  }]);
  assert.deepEqual(store.listPriorityFeed().items.map((item) => item.thread.id), [11, 10]);
  store.ignoreThread({ courseId: 1, threadId: 11, title: 'Exam moved tomorrow' });
  assert.deepEqual(store.listPriorityFeed().items.map((item) => item.thread.id), [10]);
});

test('attention state supports read, bookmark, snooze and priority feedback', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  const value = store.updateThreadAttention('1:2', {
    readAt: '2026-01-01T00:00:00.000Z',
    bookmarked: true,
    snoozedUntil: '2026-02-01T00:00:00.000Z',
    priorityOverride: 'urgent',
  });
  assert.equal(value.bookmarked, true);
  assert.equal(store.getAttention().threads['1:2'].priorityOverride, 'urgent');
});

test('completed action toggles are atomic across concurrent updates', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  store.toggleCompletedAction('1:9', '9-1');
  store.toggleCompletedAction('1:9', '9-2');
  assert.deepEqual(store.getAttention().threads['1:9'].completedActions.sort(), ['9-1', '9-2']);
  store.toggleCompletedAction('1:9', '9-1');
  assert.deepEqual(store.getAttention().threads['1:9'].completedActions, ['9-2']);
});

test('knowledge search deduplicates thread history and searches actions', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  const settings = store.getSettings();
  settings.selectedCourseIds = ['1'];
  store.saveSettings(settings);
  store.saveDigests([{
    id: 'knowledge',
    courseId: 1,
    courseCode: 'FIT0000',
    createdAt: new Date().toISOString(),
    threadSummaries: [{
      id: 7,
      number: 3,
      title: 'Submission policy',
      oneLine: 'The PDF must be uploaded before Friday.',
      actions: [{ id: '3-1', title: 'Upload PDF', details: 'Submit before Friday.' }],
    }],
  }]);
  const results = store.searchKnowledge('Upload PDF');
  assert.equal(results.length, 1);
  assert.equal(results[0].thread.id, 7);
});

test('action center transparently infers actionable legacy summaries', (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-digest-test-'));
  context.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir, safeStorage);
  const settings = store.getSettings();
  settings.selectedCourseIds = ['1'];
  store.saveSettings(settings);
  store.saveDigests([{
    id: 'legacy-action',
    courseId: 1,
    courseCode: 'FIT0000',
    createdAt: new Date().toISOString(),
    threadSummaries: [{
      id: 8,
      number: 4,
      title: 'Colab access',
      oneLine: '学生必须使用学校账号登录并启用额外服务。',
      category: 'announcement',
    }],
  }]);
  const [action] = store.listActions();
  assert.equal(action.inferred, true);
  assert.match(action.details, /旧版摘要推断/);
});
