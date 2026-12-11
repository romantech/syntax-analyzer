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

test('allows touching sibling ranges and rejects overlapping siblings at every depth', async (context) => {
  const segment = (id, begin, end, children = []) => ({
    id,
    begin,
    end,
    constituents: [],
    children,
  });
  const sample = {
    ...samples[0],
    sentence: ['I', 'saw', 'you', 'today.'],
    rootSegment: segment(1, 0, 4, [
      segment(2, 3, 4),
      segment(3, 0, 3, [segment(4, 0, 2), segment(5, 2, 3)]),
    ]),
  };
  let stored = sample;
  const baseURL = await startApp(context, {
    redis: {
      hgetall: async () => ({
        [stored.id]: JSON.stringify({ ...stored, order: 0 }),
      }),
    },
  });
  const url = `${baseURL}/editor/samples`;

  const valid = await fetch(url);
  assert.equal(valid.status, 200);
  assert.deepEqual(await valid.json(), [sample]);

  for (const rootSegment of [
    segment(1, 0, 4, [segment(2, 1, 3), segment(3, 0, 2)]),
    segment(1, 0, 4, [segment(2, 0, 3, [segment(3, 0, 2), segment(4, 1, 3)])]),
  ]) {
    stored = { ...sample, rootSegment };
    const invalid = await fetch(url);
    assert.equal(invalid.status, 503);
    assert.deepEqual(await invalid.json(), {
      status: 'error',
      message: 'Editor samples are unavailable.',
    });
  }
});

test('limits sample requests by trusted client IP before reading Redis', async (context) => {
  let reads = 0;
  const baseURL = await startApp(context, {
    isKoyeb: true,
    redis: {
      hgetall: async () => {
        reads += 1;
        return {};
      },
    },
  });
  const request = (forwardedFor) =>
    fetch(`${baseURL}/editor/samples`, {
      headers: { 'X-Forwarded-For': forwardedFor },
    });

  for (let count = 0; count < 60; count += 1) {
    const response = await request('192.0.2.1, 2001:db8:abcd:ab00::1');
    assert.equal(response.status, 200);
    await response.json();
  }

  const blocked = await request('192.0.2.2, 2001:db8:abcd:abff::2');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.deepEqual(await blocked.json(), {
    status: 'error',
    message: 'Too many sample requests.',
  });
  assert.equal(reads, 60);

  const otherClient = await request('192.0.2.2, 2001:db8:abcd:ac00::2');
  assert.equal(otherClient.status, 200);
  await otherClient.json();
  assert.equal(reads, 61);
});
