const test = require('node:test');
const assert = require('node:assert/strict');
const { extractUrls, threadToRecord } = require('../src/edClient');

test('URL extraction preserves links from posts and nested replies', () => {
  const thread = {
    id: 88,
    number: 12,
    title: 'Useful resources',
    document: 'Read https://example.edu/guide?week=2&mode=full.',
    answers: [{
      user_id: 2,
      document: 'Staff link: [spec](https://docs.example.com/spec-v3.pdf)',
      comments: [{ document: '<a href="https://video.example.org/watch?v=abc&list=2">recording</a>' }],
    }],
  };
  assert.deepEqual(extractUrls(thread), [
    'https://example.edu/guide?week=2&mode=full',
    'https://docs.example.com/spec-v3.pdf',
    'https://video.example.org/watch?v=abc&list=2',
  ]);

  const record = threadToRecord(thread, [], { region: 'au', courseId: 7 });
  assert.equal(record.links.length, 3);
  assert.equal(record.sourceUrl, 'https://edstem.org/au/courses/7/discussion/88');
});
