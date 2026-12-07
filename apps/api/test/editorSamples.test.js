const assert = require('node:assert/strict');
const { test } = require('node:test');
const samples = require('../data/editor-samples.json');
const { startApp } = require('../test-support/app');

test('serves the current Redis hash in display order and distinguishes an empty catalog from a failure', async (context) => {
  const fields = Object.fromEntries(
    samples
      .map((sample, index) => [
        sample.id,
        JSON.stringify({ ...sample, order: index + 1 }),
      ])
      .reverse(),
  );
  let value = fields;
  const baseURL = await startApp(context, {
    redis: {
      hgetall: async (key) => {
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

  const added = { ...samples[0], id: 'localAddedSample00001' };
  value = { ...fields, [added.id]: JSON.stringify({ ...added, order: 0 }) };
  delete value[samples[0].id];
  const updated = await fetch(url);
  assert.equal(updated.status, 200);
  assert.deepEqual(await updated.json(), [added, ...samples.slice(1)]);

  value = {};
  const empty = await fetch(url);
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), []);

  for (const invalid of [
    { [samples[0].id]: '{' },
    { [samples[0].id]: JSON.stringify(samples[0]) },
    { [samples[1].id]: fields[samples[0].id] },
  ]) {
    value = invalid;
    const failed = await fetch(url);
    assert.equal(failed.status, 503);
    assert.deepEqual(await failed.json(), {
      status: 'error',
      message: 'Editor samples are unavailable.',
    });
  }
});
