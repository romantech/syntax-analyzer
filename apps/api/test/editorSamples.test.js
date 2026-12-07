const assert = require('node:assert/strict');
const { test } = require('node:test');
const samples = require('../data/editor-samples.json');
const { startApp } = require('../test-support/app');

test('serves the current Redis sample list and distinguishes an empty list from a failure', async (context) => {
  let value = JSON.stringify(samples);
  const baseURL = await startApp(context, {
    redis: {
      get: async (key) => {
        assert.equal(key, 'editor:samples');
        return value;
      },
    },
  });
  const url = `${baseURL}/editor/samples`;
  const original = await fetch(url);
  assert.equal(original.status, 200);
  assert.equal(original.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await original.json(), samples);

  for (const current of [samples.slice(1), []]) {
    value = JSON.stringify(current);
    const updated = await fetch(url);
    assert.equal(updated.status, 200);
    assert.deepEqual(await updated.json(), current);
  }

  for (const invalid of [null, '{', JSON.stringify([samples[0], samples[0]])]) {
    value = invalid;
    const failed = await fetch(url);
    assert.equal(failed.status, 503);
    assert.deepEqual(await failed.json(), {
      status: 'error',
      message: 'Editor samples are unavailable.',
    });
  }
});
