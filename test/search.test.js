const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSearchQuery, containsVariant, scoreDocument } = require('../src/search');

test('Chinese natural questions become concepts plus a non-blocking action intent', () => {
  const query = buildSearchQuery('实验课要做什么');
  assert.equal(query.actionIntent, true);
  assert.deepEqual(query.concepts.map((concept) => concept.key), ['lab']);
});

test('English action-question scaffolding does not become a required keyword', () => {
  const query = buildSearchQuery('What do I need to do in the lab?');
  assert.equal(query.actionIntent, true);
  assert.deepEqual(query.concepts.map((concept) => concept.key), ['lab']);
});

test('Latin words use token boundaries so lab does not match Colab', () => {
  assert.equal(containsVariant('Access Google Colab notebooks', 'lab'), false);
  assert.equal(containsVariant('Lab before lecture?', 'lab'), true);
  assert.equal(containsVariant('第一周实验课需要安装工具', '实验课'), true);
});

test('generic tutorial notebook wording is not treated as a lab class', () => {
  const parsed = buildSearchQuery('lab');
  assert.equal(scoreDocument({ title: 'Google Colab access', details: ['Open the tutorial notebook.'] }, parsed), null);
  assert.ok(scoreDocument({ title: 'Tutorial class preparation' }, parsed));
});

test('lab, practical, applied class and 实验课 share one search concept', () => {
  for (const query of ['lab', 'practical', 'applied class', '实验课']) {
    const parsed = buildSearchQuery(query);
    assert.equal(parsed.concepts[0].key, 'lab');
    assert.ok(scoreDocument({ title: 'Lab before lecture?' }, parsed));
    assert.ok(scoreDocument({ oneLine: '第一周实验课进行环境安装。' }, parsed));
  }
});

test('procedural lab information outranks a passing lab mention', () => {
  const query = buildSearchQuery('实验课要做什么');
  const instructions = scoreDocument({
    title: 'applied class week 1',
    oneLine: '确认第一周有应用课程，将涵盖作业和实验所需工具的安装与练习。',
    details: ['第一周实验课将进行作业和实验所需工具的安装。', '学生需前往分配的实验室开始准备。'],
  }, query);
  const mention = scoreDocument({
    title: 'Looking for group members',
    oneLine: '有学生在实验课中寻找同学加入竞赛小组。',
  }, query);
  assert.ok(instructions.score > mention.score);
  assert.match(instructions.bestSnippet, /安装|准备/);
});

test('action snippets stay tied to the matched concept in multi-topic summaries', () => {
  const result = scoreDocument({
    title: 'Week 1 plan',
    details: [
      '请参加讲座，获取课程计划。',
      'Lab 1 内容是构建 KNN 模型。',
    ],
  }, buildSearchQuery('实验课要做什么'));
  assert.match(result.bestSnippet, /Lab 1/);
});

test('mixed English query keeps domain and exact document concepts', () => {
  const query = buildSearchQuery('How do I upload PDF?');
  assert.deepEqual(query.concepts.map((concept) => concept.key), ['submission', 'term:pdf']);
  assert.ok(scoreDocument({
    title: 'Submission policy',
    actions: [{ title: 'Upload PDF', details: 'Submit before Friday.' }],
  }, query));
});
