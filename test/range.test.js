const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRange } = require('../utils/range');

test('parseRange handles full and partial ranges', () => {
  assert.equal(parseRange(undefined, 100), null);
  assert.deepEqual(parseRange('bytes=0-9', 100), { start: 0, end: 9 });
  assert.deepEqual(parseRange('bytes=90-', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=90-999', 100), { start: 90, end: 99 });
});

test('parseRange handles suffix ranges', () => {
  assert.deepEqual(parseRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=-1000', 100), { start: 0, end: 99 });
});

test('parseRange rejects invalid ranges and ignores multi ranges', () => {
  assert.deepEqual(parseRange('bytes=100-', 100), { invalid: true });
  assert.deepEqual(parseRange('bytes=50-40', 100), { invalid: true });
  assert.deepEqual(parseRange('bytes=-0', 100), { invalid: true });
  assert.deepEqual(parseRange('bytes=-', 100), { invalid: true });
  assert.deepEqual(parseRange('items=0-9', 100), { invalid: true });
  assert.equal(parseRange('bytes=0-9,20-29', 100), null);
});
