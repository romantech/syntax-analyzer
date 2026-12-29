const assert = require('node:assert/strict');
const { test } = require('node:test');
const explanations = require('../data/editor-sample-explanations.json');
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
      hget: async () => null,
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

  const detail = await fetch(
    `${baseURL}/editor/sample-explanation?id=${samples[0].id}&language=ko`,
    {
      headers: { 'X-Forwarded-For': '192.0.2.1, 2001:db8:abcd:ab00::1' },
    },
  );
  assert.equal(detail.status, 404);

  const otherClient = await request('192.0.2.2, 2001:db8:abcd:ac00::2');
  assert.equal(otherClient.status, 200);
  await otherClient.json();
  assert.equal(reads, 61);
});

test('serves one reviewed explanation for every sample and language with matching highlights', async (context) => {
  const records = new Map(
    explanations.map((entry) => [`${entry.id}:${entry.language}`, entry]),
  );
  const languages = ['ko', 'en', 'ja', 'zh-Hans'];
  assert.equal(explanations.length, samples.length * languages.length);
  const base = await startApp(context, {
    redis: {
      hget: async (key, field) => {
        if (key === 'editor:samples')
          return JSON.stringify({
            ...samples.find((s) => s.id === field),
            order: 1,
          });
        assert.equal(key, 'editor:sample-explanations');
        return JSON.stringify(records.get(field));
      },
    },
  });
  for (const { id, sentence } of samples) {
    let highlights;
    for (const language of languages) {
      const response = await fetch(
        `${base}/editor/sample-explanation?id=${id}&language=${language}`,
      );
      assert.equal(response.status, 200, `${id}:${language}`);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const record = await response.json();
      assert.deepEqual(record, records.get(`${id}:${language}`));
      assert.deepEqual(record.sentence, sentence);
      const { words, expressions, grammar } = record.explanation;
      assert.ok(grammar.length);
      const actual = {
        words: words.map(({ term, ipa, indices }) => [term, ipa, indices]),
        expressions: expressions.map(({ term, indices }) => [term, indices]),
        grammar: grammar.map(({ indices }) => indices),
      };
      highlights ??= actual;
      assert.deepEqual(actual, highlights, `${id}:${language}`);
    }
  }
});

test('sample notes follow exact tokens across tag edits and fail independently of the catalog', async (context) => {
  const sample = { ...samples[0], order: 1 };
  const original = explanations.find(
    (entry) => entry.id === sample.id && entry.language === 'ko',
  );
  let value = JSON.stringify(original);
  const base = await startApp(context, {
    redis: {
      hgetall: async () => ({ [sample.id]: JSON.stringify(sample) }),
      hget: async (key) =>
        key === 'editor:samples' ? JSON.stringify(sample) : value,
    },
  });
  const get = (id = sample.id, language = 'ko') =>
    fetch(`${base}/editor/sample-explanation?id=${id}&language=${language}`);
  assert.equal((await get('invalid')).status, 400);
  assert.equal((await get(sample.id, 'xx')).status, 400);
  assert.equal((await get(sample.id, 'en')).status, 404);
  sample.rootSegment = { ...sample.rootSegment, children: [] };
  assert.deepEqual(await (await get()).json(), original);
  sample.sentence = ['Regional', ...sample.sentence.slice(1)];
  assert.equal((await get()).status, 404);
  sample.sentence = samples[0].sentence;
  value = null;
  assert.equal((await get()).status, 404);
  const invalid = structuredClone(original);
  invalid.explanation.words[0].indices = [sample.sentence.length - 1];
  for (value of ['{', JSON.stringify(invalid)]) {
    assert.equal((await get()).status, 503);
    assert.deepEqual(await (await fetch(`${base}/editor/samples`)).json(), [
      { ...samples[0], rootSegment: sample.rootSegment },
    ]);
  }
});
