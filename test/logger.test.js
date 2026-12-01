const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { redactText } = require('../src/logger');

describe('redactText', () => {
  it('strips bearer tokens and api keys', () => {
    const text = redactText('Authorization: Bearer abcdefghijklmnop sk-1234567890abcdef');
    assert.match(text, /Bearer \[REDACTED\]/);
    assert.match(text, /sk-\[REDACTED\]/);
    assert.doesNotMatch(text, /abcdefghijklmnop/);
  });

  it('strips ed-like tokens', () => {
    const text = redactText('edToken=VtgABCDEFGHijklmnop123456');
    assert.match(text, /\[REDACTED\]/);
    assert.doesNotMatch(text, /VtgABCDEFGH/);
  });
});
