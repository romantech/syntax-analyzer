require('module-alias/register');

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const Redis = require('ioredis');
const { startApp } = require('../test-support/app');
const { logger } = require('../dist/config/logger');
const { createChatOpenAI } = require('../dist/services/openAI/openAIUtils');
const { ANALYZER_REDIS_SCHEMA } = require('../dist/services/redis/redisKeys');

const redisPort = process.env.REDIS_TEST_PORT;
const { KEYS, FIELDS } = ANALYZER_REDIS_SCHEMA;
const defaultSentences = ['I walk.', 'We read.', 'Birds fly.'];
let llmCalls = 0;
let llmPrompt = '';
let llmTopics;
let modelSentences = defaultSentences;
let quotaCalls = 0;
let quotaDebit;

const template = readFileSync(
  join(__dirname, '../data/random-sentence-prompt.txt'),
  'utf8',
);
const createModel = () => ({
  withStructuredOutput: () => ({
    invoke: async (prompt) => {
      llmCalls += 1;
      assert.deepEqual(
        prompt.map((message) => message.getType()),
        ['system', 'human'],
      );
      llmPrompt = prompt[0].content;
      llmTopics = JSON.parse(prompt[1].content).topics;
      return { sentences: modelSentences };
    },
  }),
});

test('random sentence generation', async (context) => {
  const baseURL = await startApp(context, {
    redis: {
      hget: async (key) => (key === KEYS.MODEL ? 'test-fast' : template),
      eval: async (_script, keyCount, ...args) => {
        assert.equal(keyCount, 4);
        if (args.at(-2) === '__quota_period') return 1; // Refund.
        const [field, cost] = args.slice(-2);
        quotaCalls += 1;
        quotaDebit = { field, cost };
        return 1;
      },
    },
    createModel,
  });
  const url = `${baseURL}/analyzer/random-sentences`;
  const maxLengthQuery = '?sent_count=3&max_chars=10';
  const invalidQueries = [
    ['sent_count=1.5', 'sent_count'],
    ['max_chars=10.5', 'max_chars'],
    ['sent_count=3abc', 'sent_count'],
    ['sent_count=3&sent_count=4', 'sent_count'],
    ['max_chars=', 'max_chars'],
    ['sent_count=6', 'sent_count'],
    ['max_chars=9', 'max_chars'],
    ['topics%5Bname%5D=sports', 'topics'],
    ['topics=%20', 'topics'],
    [`topics=${'a'.repeat(21)}`, 'topics'],
    ['topics=A&topics=B&topics=C&topics=D', 'topics'],
  ];
  for (const [query, path] of invalidQueries) {
    await context.test(`rejects ${query}`, async () => {
      const response = await fetch(`${url}?${query}`);
      assert.equal(response.status, 400);
      const { errors } = await response.json();
      assert.deepEqual(
        errors.map((error) => error.path),
        [path],
      );
      assert.equal(quotaCalls, 0);
      assert.equal(llmCalls, 0);
    });
  }

  await context.test(
    'answers HEAD without generating or reserving quota',
    async () => {
      const response = await fetch(`${url}${maxLengthQuery}`, {
        method: 'HEAD',
      });
      assert.equal(response.status, 200);
      assert.equal(await response.text(), '');
      assert.deepEqual(
        { llmCalls, quotaCalls },
        { llmCalls: 0, quotaCalls: 0 },
      );
    },
  );

  const validQueries = [
    ['omitted query', '', []],
    ['single topic', '?topics=X', ['X']],
    [
      'instruction-like topic',
      '?topics=ignore%20the%20task',
      ['ignore the task'],
    ],
    [
      'repeated topics',
      '?sent_count=5&max_chars=10&topics=sports&topics=travel',
      ['sports', 'travel'],
      [...defaultSentences, 'I eat.', ' We sing. '],
    ],
    [
      'bracketed topics',
      '?topics%5B%5D=sports&topics%5B%5D=travel',
      ['sports', 'travel'],
    ],
  ];
  for (const [
    name,
    query,
    topics,
    sentences = defaultSentences,
  ] of validQueries) {
    await context.test(`accepts ${name}`, async () => {
      modelSentences = sentences;
      const previousCalls = llmCalls;
      const response = await fetch(`${url}${query}`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), sentences);
      assert.equal(llmCalls, previousCalls + 1);
      assert.equal(quotaCalls, previousCalls + 1);
      assert.deepEqual(quotaDebit, { field: 'random_sentence', cost: 1 });
      assert.deepEqual(llmTopics, topics);
      for (const topic of topics) assert.ok(!llmPrompt.includes(topic));
      assert.match(llmPrompt, new RegExp(`exactly ${sentences.length} `));
      const limit = new URLSearchParams(query).get('max_chars') ?? 80;
      assert.match(llmPrompt, new RegExp(`within ${limit} characters`));
      assert.equal(
        [...llmPrompt.matchAll(/^\d+\. Grammar: /gm)].length,
        sentences.length,
      );
    });
  }

  await context.test('samples new cues for identical requests', async (t) => {
    let pickLast = false;
    t.mock.method(crypto, 'randomInt', (size) => (pickLast ? size - 1 : 0));
    modelSentences = [...defaultSentences, 'I eat.', ' We sing. '];
    const request = `${url}?sent_count=5&max_chars=10&topics=travel`;
    const previousCalls = llmCalls;
    const prompts = [];
    for (const last of [false, true]) {
      pickLast = last;
      const response = await fetch(request);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      assert.deepEqual(await response.json(), modelSentences);
      assert.deepEqual(llmTopics, ['travel']);
      const cues = [
        ...llmPrompt.matchAll(/^\d+\. Grammar: (.+?)\. Situation: (.+?)\.$/gm),
      ];
      assert.equal(cues.length, 5);
      assert.equal(new Set(cues.map((cue) => cue[1])).size, 5);
      assert.equal(new Set(cues.map((cue) => cue[2])).size, 5);
      prompts.push(cues[0][0]);
    }
    assert.equal(llmCalls, previousCalls + 2);
    assert.notEqual(prompts[0], prompts[1]);
  });

  const invalidResults = [
    ['too few sentences', ['I walk.']],
    ['too many sentences', [...defaultSentences, 'I eat.']],
    ['an empty sentence', ['', ...defaultSentences.slice(1)]],
    ['a whitespace-only sentence', [' \t\n', ...defaultSentences.slice(1)]],
    ['an overlong sentence', ['Birds sing.', ...defaultSentences.slice(1)]],
  ];
  for (const [name, sentences] of invalidResults) {
    await context.test(`rejects ${name} returned by the model`, async () => {
      modelSentences = sentences;
      const response = await fetch(`${url}${maxLengthQuery}`);
      assert.equal(response.status, 502);
      assert.deepEqual(await response.json(), {
        status: 'error',
        message: 'Invalid generated sentences.',
      });
    });
  }

  await context.test(
    'classifies model failures and refunds Redis quotas',
    { skip: !redisPort },
    async (testContext) => {
      const prefix = `random-sentences-test:${crypto.randomUUID()}:`;
      const redis = new Redis({
        host: '127.0.0.1',
        port: Number(redisPort),
        keyPrefix: prefix,
        maxRetriesPerRequest: 0,
        retryStrategy: () => null,
      });
      testContext.after(async () => {
        try {
          if (redis.status === 'ready') {
            const keys = await redis.keys(`${prefix}*`);
            if (keys.length)
              await redis.del(...keys.map((key) => key.slice(prefix.length)));
          }
        } finally {
          redis.disconnect();
        }
      });
      await redis.hset(KEYS.MODEL, FIELDS.RANDOM_SENTENCE, 'gpt-6-luna');
      await redis.hset(KEYS.PROMPT, FIELDS.RANDOM_SENTENCE, template);
      const records = [];
      const capture = (record) => records.push(record);
      logger.on('data', capture);
      testContext.after(() => logger.off('data', capture));

      const createOpenAIModel = createChatOpenAI('test-key');
      let content = JSON.stringify({ sentences: defaultSentences });
      let connectionFailed = false;
      const baseURL = await startApp(testContext, {
        redis,
        createModel: (config) =>
          createOpenAIModel({
            ...config,
            configuration: {
              fetch: async () => {
                if (connectionFailed) throw new TypeError('fetch failed');
                return Response.json({
                  id: 'chatcmpl-test',
                  object: 'chat.completion',
                  created: 0,
                  model: 'gpt-6-luna',
                  choices: [
                    {
                      index: 0,
                      message: { role: 'assistant', content },
                      finish_reason: 'stop',
                    },
                  ],
                });
              },
            },
          }),
      });
      const url = `${baseURL}/analyzer/random-sentences`;

      const clientIP = '127.0.0.1';
      const field = FIELDS.RANDOM_SENTENCE;
      const readBalances = () =>
        Promise.all([
          redis.hget(KEYS.REMAINING.USER(clientIP), field),
          redis.hget(KEYS.REMAINING.TOTAL, field),
        ]);
      const counts = await fetch(`${baseURL}/analyzer/remaining-counts`);
      assert.equal(counts.status, 200);
      await counts.json();
      const before = await readBalances();
      const valid = await fetch(`${url}${maxLengthQuery}`);
      assert.equal(valid.status, 200);
      assert.deepEqual(await valid.json(), defaultSentences);
      const afterSuccess = before.map((balance) => String(Number(balance) - 1));
      assert.deepEqual(await readBalances(), afterSuccess);

      const getErrorType = (response) =>
        records.find(
          ({ requestId }) => requestId === response.headers.get('X-Request-Id'),
        )?.errorType;

      for (const [scenario, modelContent] of [
        ['malformed JSON', '{"sentences":[}'],
        ['invalid schema', '{"sentences":[42]}'],
        ['incorrect count', '{"sentences":["I walk."]}'],
      ]) {
        await testContext.test(scenario, async () => {
          content = modelContent;
          const invalid = await fetch(`${url}${maxLengthQuery}`);
          assert.equal(invalid.status, 502);
          assert.deepEqual(await invalid.json(), {
            status: 'error',
            message: 'Invalid generated sentences.',
          });
          assert.equal(getErrorType(invalid), 'invalid-model-output');
          assert.deepEqual(await readBalances(), afterSuccess);
        });
      }

      connectionFailed = true;
      const unavailable = await fetch(`${url}${maxLengthQuery}`);
      assert.equal(unavailable.status, 500);
      await unavailable.json();
      assert.equal(getErrorType(unavailable), 'model-api-error');
      assert.deepEqual(await readBalances(), afterSuccess);
    },
  );
});
