require('module-alias/register');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  ContentFilterFinishReasonError,
  LengthFinishReasonError,
} = require('openai/core/error');
const { createChatOpenAI } = require('../dist/services/openAI/openAIUtils');
const {
  generateStructuredAnalysis,
} = require('../dist/services/openAI/structuredAnalysis');
const { startApp, analysisPromptValues } = require('../test-support/app');
const prepositionalAttachmentCases = require('../test-support/prepositionalAttachmentCases');

test('serves structured basic analyses with existing quota and response fields', async (context) => {
  const sentence = ['The', 'team', 'that', 'won', 'cheered', '.'];
  const validSpans = [
    { begin: 3, end: 4, tags: ['verb'] },
    { begin: 4, end: 5, tags: ['noun phrase'] },
    { begin: 0, end: 5, tags: ['independent clause'] },
    { begin: 0, end: 4, tags: ['subject', 'subject'] },
    { begin: 4, end: 5, tags: ['verb'] },
    { begin: 0, end: 4, tags: ['noun phrase'] },
    {
      begin: 2,
      end: 4,
      tags: ['adjectival clause', 'relative clause', 'dependent clause'],
    },
  ];
  let completion;
  let retryCompletion;
  let reserves = 0;
  let refunds = 0;
  let modelCalls = 0;
  let promptReads = 0;
  let model = 'gpt-6-luna';
  const requestedModels = [];
  let promptValues = analysisPromptValues;
  const systemMessages = [];
  const createModel = createChatOpenAI('test-key');

  const baseURL = await startApp(context, {
    redis: {
      hget: async () => model,
      hmget: async (key, ...fields) => {
        assert.equal(key, 'analyzer:prompt');
        assert.deepEqual(fields, [
          'analysis_structured',
          'analysis_structured_retry',
        ]);
        promptReads++;
        return promptValues;
      },
      eval: async (_script, _keyCount, ...args) => {
        if (args.at(-1) === 1) {
          assert.equal(args.at(-2), 'analysis');
          reserves++;
        } else {
          assert.equal(args.at(-4), 'analysis');
          assert.equal(args.at(-3), 1);
          refunds++;
        }
        return 1;
      },
    },
    createModel: (config) =>
      createModel({
        ...config,
        configuration: {
          fetch: async (url, init) => {
            modelCalls++;
            const request = JSON.parse(init.body);
            assert.equal(new URL(url).pathname, '/v1/chat/completions');
            requestedModels.push(request.model);
            assert.equal(request.reasoning_effort, 'low');
            assert.equal(request.response_format.type, 'json_schema');
            assert.equal(request.response_format.json_schema.strict, true);
            const tagEnum =
              request.response_format.json_schema.schema.properties.spans.items
                .properties.tags.items.enum;
            assert.ok(tagEnum.includes('locative complement'));
            assert.ok(tagEnum.includes('perfect auxiliary'));
            assert.deepEqual(JSON.parse(request.messages[1].content), sentence);
            assert.ok(!Object.hasOwn(request, 'temperature'));
            systemMessages.push(request.messages[0].content);
            const choice = { index: 0, finish_reason: 'stop', ...completion };
            if (retryCompletion) {
              model = 'gpt-6-luna';
              completion = retryCompletion;
              retryCompletion = undefined;
            }
            return Response.json({
              id: 'chatcmpl-test',
              object: 'chat.completion',
              created: 1,
              model: request.model,
              choices: [choice],
            });
          },
        },
      }),
  });
  const analyze = () =>
    fetch(`${baseURL}/analyzer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'fast-ft', sentence }),
    });

  completion = {
    message: {
      role: 'assistant',
      content: JSON.stringify({ spans: validSpans }),
    },
  };
  const success = await analyze();
  assert.equal(success.status, 200);
  const analysis = await success.json();
  assert.deepEqual(analysis.sentence, sentence);
  assert.equal(analysis.source, 'user');
  assert.equal(analysis.isAnalyzedByGPT, true);
  assert.equal(new Date(analysis.createdAt).toISOString(), analysis.createdAt);
  assert.ok(analysis.id);
  assert.deepEqual(analysis.rootSegment.constituents, []);
  assert.deepEqual(
    [analysis.rootSegment.begin, analysis.rootSegment.end],
    [0, 6],
  );

  const [sentenceSpan, period] = analysis.rootSegment.children;
  assert.deepEqual(sentenceSpan.constituents, []);
  const [subject, verb] = sentenceSpan.children;
  assert.deepEqual(
    subject.constituents.map(({ elementId, type }) => [elementId, type]),
    [
      [1, 'token-group'],
      [16, 'phrase'],
    ],
  );
  assert.deepEqual(
    subject.children.map(({ begin, end }) => [begin, end]),
    [
      [0, 2],
      [2, 4],
    ],
  );
  const relative = subject.children[1];
  assert.deepEqual(
    relative.constituents.map(({ abbreviation }) => abbreviation),
    ['rel.cl'],
  );
  assert.deepEqual(
    relative.children.map(({ begin, end }) => [begin, end]),
    [
      [2, 3],
      [3, 4],
    ],
  );
  assert.deepEqual(
    verb.constituents.map(({ label, type }) => [label, type]),
    [['verb', 'token']],
  );
  assert.deepEqual([period.begin, period.end, period.constituents], [5, 6, []]);
  assert.equal(reserves, 1);
  assert.equal(refunds, 0);

  const badSpans = [
    [
      { begin: 0, end: 3, tags: ['subject'] },
      { begin: 2, end: 4, tags: ['relative clause'] },
    ],
    [{ begin: 0, end: 7, tags: ['subject'] }],
    [{ begin: 2, end: 2, tags: ['verb'] }],
    [{ begin: 0, end: 2, tags: ['unknown tag'] }],
    [{ begin: 5, end: 6, tags: ['adverb'] }],
  ];
  retryCompletion = completion;
  completion = {
    message: {
      role: 'assistant',
      content: JSON.stringify({ spans: badSpans[0] }),
    },
  };
  model = ' gpt-6.1-terra ';
  const recovered = await analyze();
  assert.equal(recovered.status, 200);
  await recovered.json();
  assert.equal(reserves, 2);
  assert.equal(refunds, 0);
  assert.deepEqual(requestedModels, [
    'gpt-6-luna',
    'gpt-6.1-terra',
    'gpt-6.1-terra',
  ]);
  assert.equal(modelCalls, 3);
  assert.equal(promptReads, 2);
  const [initial, repeated, retried] = systemMessages;
  assert.equal(repeated, initial);
  assert.ok(initial.startsWith(analysisPromptValues[0]));
  assert.match(initial, /"passive auxiliary"/);
  assert.match(initial, /"past participle"/);
  assert.ok(!initial.includes(analysisPromptValues[1]));
  assert.equal(
    retried,
    initial.replace(analysisPromptValues[0], analysisPromptValues.join('\n')),
  );

  for (const spans of badSpans) {
    completion = {
      message: { role: 'assistant', content: JSON.stringify({ spans }) },
    };
    const response = await analyze();
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      status: 'error',
      message: 'Invalid sentence analysis.',
    });
  }

  completion = {
    message: { role: 'assistant', content: null, refusal: 'Refused' },
  };
  const refusal = await analyze();
  assert.equal(refusal.status, 502);
  await refusal.json();

  completion = {
    finish_reason: 'length',
    message: {
      role: 'assistant',
      content: JSON.stringify({ spans: validSpans }),
    },
  };
  const truncated = await analyze();
  assert.equal(truncated.status, 502);
  await truncated.json();
  assert.equal(refunds, badSpans.length + 2);
  assert.equal(reserves, refunds + 2);
  assert.equal(modelCalls, reserves + 5);

  for (const spans of [
    [],
    [
      { begin: 0, end: 5, tags: ['independent clause'] },
      { begin: 0, end: 1, tags: ['noun phrase'] },
    ],
  ]) {
    const before = { modelCalls, reserves, refunds };
    const unusableCompletion = {
      message: { role: 'assistant', content: JSON.stringify({ spans }) },
    };
    completion = unusableCompletion;
    retryCompletion = {
      message: {
        role: 'assistant',
        content: JSON.stringify({ spans: validSpans }),
      },
    };
    const recovery = await analyze();
    assert.equal(recovery.status, 200);
    assert.deepEqual((await recovery.json()).sentence, sentence);
    assert.equal(modelCalls, before.modelCalls + 2);
    assert.equal(reserves, before.reserves + 1);
    assert.equal(refunds, before.refunds);

    completion = unusableCompletion;
    const failure = await analyze();
    assert.equal(failure.status, 502);
    assert.deepEqual(await failure.json(), {
      status: 'error',
      message: 'Invalid sentence analysis.',
    });
    assert.equal(modelCalls, before.modelCalls + 4);
    assert.equal(reserves, before.reserves + 2);
    assert.equal(refunds, before.refunds + 1);
  }

  const callsBeforeMissingPrompt = modelCalls;
  const refundsBeforeMissingPrompt = refunds;
  for (const values of [
    [null, analysisPromptValues[1]],
    [analysisPromptValues[0], '  '],
  ]) {
    promptValues = values;
    const missing = await analyze();
    assert.equal(missing.status, 500);
    assert.deepEqual(await missing.json(), {
      status: 'error',
      message: 'Failed to retrieve analysis prompts.',
    });
  }
  assert.equal(modelCalls, callsBeforeMissingPrompt);
  assert.equal(refunds, refundsBeforeMissingPrompt + 2);
});

test('rechecks missing one-word subjects in separate and consecutive sentences', async (context) => {
  const first = 'Money played a part in their decision to get divorced .';
  const second = 'It had an influence on their decision to split up .';
  const common = (objectEnd) => [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 2, tags: ['verb'] },
    { begin: 2, end: objectEnd, tags: ['object', 'noun phrase'] },
    { begin: 2, end: 3, tags: ['determiner'] },
    { begin: 4, end: 10, tags: ['prepositional phrase'] },
    { begin: 5, end: 10, tags: ['prepositional object', 'noun phrase'] },
    { begin: 5, end: 6, tags: ['determiner'] },
    { begin: 7, end: 10, tags: ['infinitive phrase'] },
  ];
  const part = [
    ...common(4),
    { begin: 7, end: 9, tags: ['to-infinitive'] },
    { begin: 8, end: 9, tags: ['verb'] },
    { begin: 9, end: 10, tags: ['subject complement', 'adjective'] },
  ];
  const influence = [...common(10), { begin: 8, end: 10, tags: ['verb'] }];
  const both = [
    ...part,
    ...influence.map(({ begin, end, tags }) => ({
      begin: begin + 11,
      end: end + 11,
      tags,
    })),
  ];
  const short = [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 2, tags: ['verb'] },
    { begin: 3, end: 4, tags: ['subject'] },
    { begin: 4, end: 5, tags: ['verb'] },
  ];
  await assertAnalysisSpans(context, [
    { sentence: first, spans: part, invalidSpans: part.slice(1) },
    {
      sentence: second,
      spans: influence,
      invalidSpans: [
        { begin: 0, end: 1, tags: ['noun phrase'] },
        ...influence.slice(1),
      ],
    },
    {
      sentence: `${first} ${second}`,
      spans: both,
      invalidSpans: both.filter(({ tags }) => !tags.includes('subject')),
      // The retry includes the final period in the object and its nested PP.
      modelSpans: both.map((span) =>
        [13, 15, 16].includes(span.begin) && span.end === 21
          ? { ...span, end: 22 }
          : span,
      ),
    },
    {
      sentence: 'Birds sang . They flew .',
      spans: short,
      invalidSpans: short.filter(({ begin }) => begin !== 3),
    },
    {
      sentence: 'Rain fell . We left .',
      spans: short,
      modelSpans: short.map((span) =>
        span.tags.includes('subject')
          ? { ...span, tags: ['noun phrase', 'subject'] }
          : span,
      ),
    },
    {
      sentence: 'Stop . Now listen .',
      spans: [
        { begin: 0, end: 1, tags: ['verb'] },
        { begin: 2, end: 3, tags: ['adverbial', 'adverb'] },
        { begin: 3, end: 4, tags: ['verb'] },
      ],
    },
    {
      sentence: 'Please listen .',
      // An invalid second tree must not lose the usable imperative.
      invalidSpans: [{ begin: 1, end: 2, tags: ['verb'] }],
      modelSpans: [{ begin: 2, end: 3, tags: ['subject'] }],
      spans: [{ begin: 1, end: 2, tags: ['verb'] }],
    },
  ]);
});

test('keeps the first analysis only for invalid output during an optional subject recheck', async () => {
  const verb = { begin: 1, end: 2, tags: ['verb'] };
  const response = (text, finish_reason = 'stop') => ({
    text,
    response_metadata: { finish_reason },
  });
  const analyze = (recheck, signal = new AbortController().signal) => {
    let first = true;
    return generateStructuredAnalysis(
      () => ({
        invoke: async () => {
          if (!first) return recheck();
          first = false;
          return response(JSON.stringify({ spans: [verb] }));
        },
      }),
      'test-analysis',
      ['Please', 'listen', '.'],
      {
        initial: analysisPromptValues[0],
        retryInstruction: analysisPromptValues[1],
      },
      signal,
    );
  };

  for (const output of [
    response('{"spans":[{"begin":0,"end":1,"tags":["subject"]}]}', 'length'),
    response('{"spans":'),
    response('{"spans":null}'),
    new LengthFinishReasonError(),
    new ContentFilterFinishReasonError(),
  ]) {
    const { rootSegment } = await analyze(() => {
      if (output instanceof Error) throw output;
      return output;
    });
    assert.deepEqual(taggedSpans(rootSegment), [verb]);
  }

  const controller = new AbortController();
  await assert.rejects(
    analyze(() => {
      controller.abort();
      return response('');
    }, controller.signal),
    { name: 'AbortError' },
  );
  const failure = new Error('Connection failed');
  await assert.rejects(
    analyze(() => {
      throw failure;
    }),
    failure,
  );
});

test('keeps determiners inside the complete subject noun phrase', async (context) => {
  const subject = { begin: 0, end: 2, tags: ['subject', 'noun phrase'] };
  const determiner = { begin: 0, end: 1, tags: ['determiner'] };
  const predicate = [
    { begin: 2, end: 4, tags: ['verb'] },
    { begin: 2, end: 3, tags: ['modal verb'] },
    { begin: 3, end: 4, tags: ['verb'] },
    { begin: 4, end: 5, tags: ['object'] },
    { begin: 5, end: 6, tags: ['adverbial', 'adverb'] },
    { begin: 6, end: 7, tags: ['adverbial', 'adverb'] },
  ];
  await assertAnalysisSpans(context, [
    {
      sentence: 'The volunteers will pack lunches together tomorrow .',
      spans: [subject, determiner, ...predicate],
      modelSpans: [{ begin: 1, end: 2, tags: ['subject'] }, ...predicate],
    },
    {
      sentence: 'A volunteer arrived .',
      spans: [
        { ...subject, tags: ['noun phrase', 'subject'] },
        determiner,
        { begin: 2, end: 3, tags: ['verb'] },
      ],
      modelSpans: [
        { ...subject, tags: ['noun phrase'] },
        { begin: 1, end: 2, tags: ['subject'] },
        { begin: 2, end: 3, tags: ['verb'] },
      ],
    },
    {
      sentence: 'An experienced volunteer arrived .',
      spans: [
        { ...subject, end: 3 },
        determiner,
        { begin: 1, end: 2, tags: ['adjective'] },
        { begin: 3, end: 4, tags: ['verb'] },
      ],
    },
    {
      sentence: 'The volunteers from Seattle arrived .',
      spans: [
        { ...subject, end: 4 },
        determiner,
        { begin: 2, end: 4, tags: ['prepositional phrase'] },
        { begin: 4, end: 5, tags: ['verb'] },
      ],
      modelSpans: [
        { ...subject, end: 4 },
        { begin: 1, end: 2, tags: ['subject'] },
        { begin: 2, end: 4, tags: ['prepositional phrase'] },
        { begin: 4, end: 5, tags: ['verb'] },
      ],
    },
    {
      sentence: 'Those volunteers arrived .',
      spans: [subject, determiner, { begin: 2, end: 3, tags: ['verb'] }],
      modelSpans: [
        determiner,
        { begin: 1, end: 2, tags: ['subject'] },
        { begin: 2, end: 3, tags: ['verb'] },
      ],
    },
    {
      sentence: 'My two neighbors arrived .',
      spans: [
        { ...subject, end: 3 },
        determiner,
        { begin: 3, end: 4, tags: ['verb'] },
      ],
    },
    {
      sentence: 'I know that volunteers arrived .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { begin: 2, end: 5, tags: ['object', 'noun clause'] },
        { begin: 2, end: 3, tags: ['conjunction'] },
        { begin: 3, end: 4, tags: ['subject'] },
        { begin: 4, end: 5, tags: ['verb'] },
      ],
    },
  ]);
});

test('returns full prepositional objects and preserves the surrounding analysis', async (context) => {
  const rugSentence =
    'Under the rug , a loose thread is hiding in plain sight .';
  const rugSpans = [
    { begin: 0, end: 3, tags: ['adverbial', 'prepositional phrase'] },
    { begin: 1, end: 3, tags: ['noun phrase', 'prepositional object'] },
    { begin: 4, end: 7, tags: ['subject', 'noun phrase'] },
    { begin: 7, end: 9, tags: ['verb'] },
    { begin: 7, end: 8, tags: ['progressive auxiliary'] },
    { begin: 8, end: 9, tags: ['verb'] },
    { begin: 9, end: 12, tags: ['adverbial', 'prepositional phrase'] },
    { begin: 10, end: 12, tags: ['noun phrase', 'prepositional object'] },
  ];
  const cases = [
    {
      sentence: rugSentence,
      spans: rugSpans,
      modelSpans: [
        rugSpans[0],
        { begin: 2, end: 3, tags: ['prepositional object'] },
        ...rugSpans.slice(2),
      ],
    },
    {
      sentence: 'It hid under a thick rug .',
      spans: [
        { begin: 2, end: 6, tags: ['adverbial', 'prepositional phrase'] },
        { begin: 3, end: 6, tags: ['noun phrase', 'prepositional object'] },
      ],
      modelSpans: [
        { begin: 2, end: 6, tags: ['adverbial', 'prepositional phrase'] },
        { begin: 5, end: 6, tags: ['prepositional object'] },
      ],
    },
    {
      sentence: 'Maya is weighing rent costs against a shorter commute .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 3, tags: ['verb'] },
        { begin: 1, end: 2, tags: ['progressive auxiliary'] },
        { begin: 2, end: 3, tags: ['verb'] },
        { begin: 5, end: 9, tags: ['prepositional phrase'] },
        { begin: 6, end: 9, tags: ['noun phrase', 'prepositional object'] },
      ],
      shortObject: { begin: 8, end: 9, tags: ['prepositional object'] },
    },
    {
      sentence: 'She waited by the door .',
      spans: [
        { begin: 2, end: 5, tags: ['prepositional phrase'] },
        { begin: 3, end: 5, tags: ['noun phrase', 'prepositional object'] },
        { begin: 3, end: 4, tags: ['determiner'] },
      ],
      modelSpans: [
        { begin: 2, end: 5, tags: ['prepositional phrase'] },
        { begin: 3, end: 4, tags: ['determiner'] },
        { begin: 4, end: 5, tags: ['prepositional object'] },
      ],
    },
    {
      sentence: 'Yesterday , Omar corrected a typo on the meeting agenda .',
      spans: [
        { begin: 4, end: 10, tags: ['object', 'noun phrase'] },
        { begin: 6, end: 10, tags: ['prepositional phrase'] },
        { begin: 7, end: 10, tags: ['noun phrase', 'prepositional object'] },
      ],
      shortObject: { begin: 8, end: 10, tags: ['prepositional object'] },
    },
    {
      sentence: 'If Leo lost that key , his sister would worry .',
      spans: [
        { begin: 8, end: 10, tags: ['verb'] },
        { begin: 8, end: 9, tags: ['modal verb'] },
        { begin: 9, end: 10, tags: ['verb'] },
      ],
    },
    {
      sentence: 'She spoke with him .',
      spans: [
        { begin: 2, end: 4, tags: ['prepositional phrase'] },
        { begin: 3, end: 4, tags: ['prepositional object'] },
      ],
    },
    {
      sentence: 'She kept it in sight .',
      spans: [
        { begin: 3, end: 5, tags: ['prepositional phrase'] },
        { begin: 4, end: 5, tags: ['prepositional object'] },
      ],
    },
    {
      sentence: 'She was on a par with him .',
      spans: [
        { begin: 2, end: 7, tags: ['prepositional phrase'] },
        { begin: 6, end: 7, tags: ['prepositional object'] },
      ],
    },
    {
      sentence: 'It was hiding in plain sight .',
      spans: [
        { begin: 3, end: 6, tags: ['adverbial', 'prepositional phrase'] },
        { begin: 4, end: 6, tags: ['noun phrase', 'prepositional object'] },
      ],
      shortObject: { begin: 5, end: 6, tags: ['prepositional object'] },
    },
    {
      sentence: 'She waited by the door of the old house .',
      spans: [
        { begin: 2, end: 9, tags: ['prepositional phrase'] },
        { begin: 3, end: 9, tags: ['noun phrase', 'prepositional object'] },
        { begin: 5, end: 9, tags: ['prepositional phrase'] },
        { begin: 6, end: 9, tags: ['noun phrase', 'prepositional object'] },
      ],
    },
  ];
  await assertAnalysisSpans(
    context,
    cases.map(({ shortObject, ...fixture }) => ({
      ...fixture,
      modelSpans: shortObject
        ? [
            ...fixture.spans.slice(0, -1),
            { ...fixture.spans.at(-1), tags: ['noun phrase'] },
            shortObject,
          ]
        : fixture.modelSpans,
    })),
  );
});

test('rechecks prepositional objects ending at an adjective before unmarked words without extending across adverbials', async (context) => {
  const passiveClause = [
    { begin: 0, end: 2, tags: ['subject', 'noun phrase'] },
    { begin: 0, end: 1, tags: ['determiner'] },
    { begin: 2, end: 4, tags: ['verb'] },
    { begin: 2, end: 3, tags: ['passive auxiliary'] },
    { begin: 3, end: 4, tags: ['verb', 'past participle'] },
  ];
  const fullExplanation = [
    ...passiveClause,
    { begin: 4, end: 9, tags: ['prepositional phrase'] },
    { begin: 5, end: 9, tags: ['prepositional object', 'noun phrase'] },
    { begin: 5, end: 6, tags: ['determiner'] },
    { begin: 7, end: 8, tags: ['adjective'] },
  ];
  const shortObject = [
    { begin: 5, end: 8, tags: ['prepositional object', 'noun phrase'] },
    { begin: 5, end: 6, tags: ['determiner'] },
    { begin: 7, end: 8, tags: ['adjective'] },
  ];
  const spokeToNurse = [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 2, tags: ['verb'] },
    { begin: 2, end: 5, tags: ['prepositional phrase'] },
    { begin: 2, end: 3, tags: ['preposition'] },
    { begin: 3, end: 5, tags: ['prepositional object', 'noun phrase'] },
    { begin: 3, end: 4, tags: ['determiner'] },
  ];

  await assertAnalysisSpans(context, [
    {
      sentence: "Her opinion was changed by the nurse's calm explanation .",
      invalidSpans: [
        ...passiveClause,
        { begin: 4, end: 8, tags: ['prepositional phrase'] },
        ...shortObject,
      ],
      spans: fullExplanation,
    },
    {
      sentence: "Her view was shaped by the nurse's calm explanation .",
      invalidSpans: [
        ...passiveClause.slice(0, 2),
        { begin: 2, end: 9, tags: ['verb phrase'] },
        ...passiveClause.slice(2),
        { begin: 4, end: 9, tags: ['prepositional phrase'] },
        ...shortObject,
      ],
      spans: [
        ...passiveClause.slice(0, 2),
        { begin: 2, end: 9, tags: ['verb phrase'] },
        ...passiveClause.slice(2),
        ...fullExplanation.slice(passiveClause.length),
      ],
    },
    {
      sentence: "His plan was guided by the doctor's calmer advice .",
      spans: [
        ...passiveClause,
        { begin: 4, end: 9, tags: ['prepositional phrase'] },
        { begin: 5, end: 9, tags: ['prepositional object', 'noun phrase'] },
        { begin: 5, end: 6, tags: ['determiner'] },
        { begin: 7, end: 8, tags: ['comparative adjective'] },
      ],
    },
    {
      sentence: "Her doubt was eased by the nurse's calm explanation .",
      // An unusable retry must keep the first valid tree rather than failing.
      invalidSpans: [
        ...passiveClause,
        { begin: 4, end: 8, tags: ['prepositional phrase'] },
        ...shortObject,
      ],
      modelSpans: [
        ...passiveClause,
        { begin: 4, end: 8, tags: ['prepositional phrase'] },
        { begin: 5, end: 9, tags: ['prepositional object', 'noun phrase'] },
      ],
      spans: [
        ...passiveClause,
        { begin: 4, end: 8, tags: ['prepositional phrase'] },
        ...shortObject,
      ],
    },
    {
      sentence: 'She spoke to the nurse yesterday .',
      spans: [
        ...spokeToNurse,
        { begin: 5, end: 6, tags: ['adverbial', 'adverb'] },
      ],
    },
    {
      sentence: 'He spoke to the nurse yesterday .',
      spans: spokeToNurse,
    },
    {
      sentence: 'She spoke to the poor yesterday .',
      invalidSpans: [
        ...spokeToNurse,
        { begin: 4, end: 5, tags: ['adjective'] },
      ],
      spans: [
        ...spokeToNurse,
        { begin: 4, end: 5, tags: ['adjective'] },
        { begin: 5, end: 6, tags: ['adverbial', 'adverb'] },
      ],
    },
    {
      sentence: 'She thanked the nurse who stayed calm yesterday .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { begin: 2, end: 7, tags: ['object', 'noun phrase'] },
        { begin: 4, end: 7, tags: ['relative clause'] },
        { begin: 4, end: 5, tags: ['subject', 'relative pronoun'] },
        { begin: 5, end: 7, tags: ['verb phrase'] },
        { begin: 5, end: 6, tags: ['verb'] },
        { begin: 6, end: 7, tags: ['subject complement', 'adjective'] },
      ],
    },
    {
      sentence: 'She agreed with the nurse who stayed calm yesterday .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { begin: 2, end: 8, tags: ['prepositional phrase'] },
        { begin: 3, end: 8, tags: ['prepositional object', 'noun phrase'] },
        { begin: 5, end: 8, tags: ['relative clause'] },
        { begin: 5, end: 6, tags: ['subject', 'relative pronoun'] },
        { begin: 6, end: 8, tags: ['verb phrase'] },
        { begin: 6, end: 7, tags: ['verb'] },
        { begin: 7, end: 8, tags: ['subject complement', 'adjective'] },
      ],
    },
  ]);

  let attempts = 0;
  const crossingBaseURL = await startApp(context, {
    redis: {
      hget: async () => 'test-analysis',
      hmget: async () => analysisPromptValues,
      eval: async () => 1,
    },
    createModel: () => ({
      invoke: async () => {
        attempts++;
        return {
          response_metadata: { finish_reason: 'stop' },
          text: JSON.stringify({
            spans: [
              ...passiveClause,
              { begin: 4, end: 8, tags: ['prepositional phrase'] },
              {
                begin: 5,
                end: 9,
                tags: ['prepositional object', 'noun phrase'],
              },
            ],
          }),
        };
      },
    }),
  });
  const crossing = await fetch(`${crossingBaseURL}/analyzer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'fast-ft',
      sentence:
        "Her opinion was changed by the nurse's calm explanation .".split(' '),
    }),
  });
  assert.equal(crossing.status, 502);
  assert.equal(attempts, 2);
});

test('distinguishes gerund objects from reduced adverbial clauses', async (context) => {
  const report = { begin: 6, end: 9, tags: ['object', 'noun phrase'] };
  const sending = { begin: 5, end: 6, tags: ['gerund'] };
  const street = { begin: 4, end: 6, tags: ['object', 'noun phrase'] };
  const preposition = { begin: 2, end: 3, tags: ['preposition'] };
  const gerund = { begin: 3, end: 4, tags: ['gerund'] };
  await assertAnalysisSpans(context, [
    {
      sentence: 'Mina corrects the typo before sending her weekly report .',
      modelSpans: [
        { begin: 4, end: 9, tags: ['adverbial', 'adverbial clause'] },
        { begin: 4, end: 5, tags: ['conjunction'] },
        { begin: 5, end: 9, tags: ['gerund phrase'] },
        sending,
        report,
      ],
      spans: [
        { begin: 4, end: 9, tags: ['adverbial', 'prepositional phrase'] },
        { begin: 4, end: 5, tags: ['preposition'] },
        { begin: 5, end: 9, tags: ['prepositional object', 'gerund phrase'] },
        sending,
        report,
      ],
    },
    {
      sentence: 'She left after finishing her work .',
      modelSpans: [
        { begin: 2, end: 6, tags: ['prepositional phrase'] },
        { begin: 3, end: 6, tags: ['gerund phrase'] },
        gerund,
      ],
      spans: [
        { begin: 2, end: 6, tags: ['adverbial', 'prepositional phrase'] },
        preposition,
        { begin: 3, end: 6, tags: ['prepositional object', 'gerund phrase'] },
        gerund,
      ],
    },
    {
      sentence: 'He listened to music while studying .',
      modelSpans: [
        { begin: 4, end: 6, tags: ['adverbial clause'] },
        { begin: 4, end: 5, tags: ['conjunction'] },
        { begin: 5, end: 6, tags: ['verb'] },
      ],
      spans: [
        { begin: 4, end: 6, tags: ['adverbial', 'adverbial clause'] },
        { begin: 4, end: 5, tags: ['conjunction'] },
        { begin: 5, end: 6, tags: ['participle'] },
      ],
    },
    {
      sentence: 'While studying , she listened .',
      modelSpans: [
        { begin: 0, end: 2, tags: ['adverbial clause', 'adverbial'] },
        { begin: 0, end: 1, tags: ['conjunction'] },
        { begin: 1, end: 2, tags: ['participle phrase', 'participle'] },
      ],
      spans: [
        { begin: 0, end: 2, tags: ['adverbial', 'adverbial clause'] },
        { begin: 0, end: 1, tags: ['conjunction'] },
        { begin: 1, end: 2, tags: ['participle'] },
      ],
    },
    {
      sentence: 'Be careful when crossing the street .',
      modelSpans: [
        { begin: 2, end: 7, tags: ['adverbial clause'] },
        { begin: 2, end: 3, tags: ['conjunction'] },
        { begin: 3, end: 6, tags: ['verb phrase'] },
        { begin: 3, end: 4, tags: ['verb', 'participle'] },
        street,
      ],
      spans: [
        { begin: 2, end: 6, tags: ['adverbial', 'adverbial clause'] },
        { begin: 2, end: 3, tags: ['conjunction'] },
        { begin: 3, end: 6, tags: ['participle phrase'] },
        { begin: 3, end: 4, tags: ['participle'] },
        street,
      ],
    },
    {
      sentence: 'She left without saying goodbye .',
      modelSpans: [
        { begin: 2, end: 5, tags: ['prepositional phrase', 'adverbial'] },
        preposition,
        { begin: 3, end: 5, tags: ['gerund phrase'] },
        gerund,
      ],
      spans: [
        { begin: 2, end: 5, tags: ['adverbial', 'prepositional phrase'] },
        preposition,
        { begin: 3, end: 5, tags: ['prepositional object', 'gerund phrase'] },
        gerund,
      ],
    },
    {
      sentence: 'She left after reading became difficult .',
      spans: [
        { begin: 2, end: 6, tags: ['adverbial', 'adverbial clause'] },
        { begin: 2, end: 3, tags: ['conjunction'] },
        { begin: 3, end: 4, tags: ['subject', 'gerund'] },
        { begin: 4, end: 5, tags: ['verb'] },
        { begin: 5, end: 6, tags: ['subject complement'] },
      ],
    },
    {
      sentence: 'The day after moving in was hectic .',
      spans: [
        { begin: 0, end: 5, tags: ['subject', 'noun phrase'] },
        { begin: 2, end: 5, tags: ['prepositional phrase'] },
        preposition,
        { begin: 3, end: 5, tags: ['prepositional object', 'gerund phrase'] },
        gerund,
      ],
    },
    {
      sentence: 'Reading books before dinner helps .',
      spans: [
        { begin: 0, end: 4, tags: ['subject', 'gerund phrase'] },
        { begin: 0, end: 1, tags: ['gerund'] },
        { begin: 2, end: 4, tags: ['adverbial', 'prepositional phrase'] },
        preposition,
        { begin: 3, end: 4, tags: ['prepositional object'] },
      ],
    },
  ]);
});

test('keeps relative pronouns and their roles distinct from other uses of that', async (context) => {
  const pointing = [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 3, tags: ['verb'] },
    { begin: 1, end: 2, tags: ['perfect auxiliary'] },
    { begin: 2, end: 3, tags: ['verb', 'past participle'] },
    { begin: 3, end: 10, tags: ['object', 'noun phrase'] },
    { begin: 5, end: 10, tags: ['relative clause'] },
    { begin: 5, end: 6, tags: ['subject', 'relative pronoun'] },
    { begin: 6, end: 7, tags: ['verb'] },
    { begin: 7, end: 10, tags: ['prepositional phrase'] },
    { begin: 8, end: 10, tags: ['noun phrase', 'prepositional object'] },
  ];
  const noticed = [
    { begin: 0, end: 5, tags: ['subject', 'noun phrase'] },
    { begin: 2, end: 5, tags: ['relative clause'] },
    { begin: 2, end: 3, tags: ['object', 'relative pronoun'] },
    { begin: 3, end: 4, tags: ['subject'] },
    { begin: 4, end: 5, tags: ['verb'] },
    { begin: 5, end: 6, tags: ['verb'] },
  ];
  const withoutDetails = (spans) =>
    spans.map((span) => ({
      ...span,
      tags: span.tags.filter(
        (tag) => tag !== 'relative pronoun' && tag !== 'past participle',
      ),
    }));
  await assertAnalysisSpans(context, [
    {
      sentence: 'Leo has noticed a sign that points to the station .',
      spans: pointing,
      modelSpans: withoutDetails(pointing),
    },
    {
      sentence: 'Leo has noticed a sign which points to the station .',
      spans: pointing,
    },
    {
      sentence: 'A sign that Leo noticed fell .',
      spans: noticed,
      modelSpans: withoutDetails(noticed),
    },
    {
      sentence: 'Leo noticed that the sign was missing .',
      spans: [
        { begin: 2, end: 7, tags: ['object', 'noun clause'] },
        { begin: 2, end: 3, tags: ['conjunction'] },
        { begin: 3, end: 5, tags: ['subject', 'noun phrase'] },
        { begin: 5, end: 6, tags: ['verb'] },
        { begin: 6, end: 7, tags: ['subject complement'] },
      ],
    },
    {
      sentence: 'Leo noticed that sign .',
      spans: [
        { begin: 2, end: 4, tags: ['object', 'noun phrase'] },
        { begin: 2, end: 3, tags: ['determiner'] },
      ],
    },
  ]);
});

test('preserves prepositional phrase spans for clear and unresolved attachments', async (context) => {
  const frontedObject = { begin: 0, end: 3, tags: ['object', 'noun phrase'] };
  const restOfQuestion = [
    { begin: 3, end: 4, tags: ['do-support auxiliary'] },
    { begin: 4, end: 5, tags: ['subject'] },
    { begin: 5, end: 6, tags: ['adverbial', 'adverb'] },
    { begin: 6, end: 7, tags: ['verb'] },
    { begin: 7, end: 10, tags: ['prepositional phrase'] },
    { begin: 8, end: 10, tags: ['noun phrase', 'prepositional object'] },
  ];
  await assertAnalysisSpans(context, [
    {
      sentence: 'Which tiny label do shoppers often overlook on tea tins ?',
      spans: [frontedObject, ...restOfQuestion],
      invalidSpans: [{ ...frontedObject, end: 10 }, ...restOfQuestion],
    },
    {
      sentence: 'Which label on the tin is missing ?',
      spans: [
        { begin: 0, end: 5, tags: ['subject', 'noun phrase'] },
        { begin: 2, end: 5, tags: ['prepositional phrase'] },
        { begin: 3, end: 5, tags: ['noun phrase', 'prepositional object'] },
        { begin: 5, end: 7, tags: ['verb phrase'] },
        { begin: 5, end: 6, tags: ['verb'] },
        { begin: 6, end: 7, tags: ['subject complement'] },
      ],
    },
    {
      sentence: 'Shoppers waited outside the store .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { begin: 2, end: 5, tags: ['adverbial', 'prepositional phrase'] },
        { begin: 3, end: 5, tags: ['noun phrase', 'prepositional object'] },
      ],
    },
    {
      sentence: 'Which label on the tin did shoppers overlook ?',
      spans: [
        { begin: 0, end: 5, tags: ['object', 'noun phrase'] },
        { begin: 2, end: 5, tags: ['prepositional phrase'] },
        { begin: 3, end: 5, tags: ['noun phrase', 'prepositional object'] },
        { begin: 5, end: 6, tags: ['do-support auxiliary'] },
        { begin: 6, end: 7, tags: ['subject'] },
        { begin: 7, end: 8, tags: ['verb'] },
      ],
    },
  ]);
});

test('preserves idiomatic object boundaries and nested prepositional attachments', async (context) => {
  await assertAnalysisSpans(context, prepositionalAttachmentCases);
});

test('separates linking verbs from complements and preserves comparative spans', async (context) => {
  const trailSpans = [
    { begin: 0, end: 5, tags: ['adverbial clause'] },
    { begin: 0, end: 1, tags: ['conjunction'] },
    { begin: 1, end: 3, tags: ['subject', 'noun phrase'] },
    { begin: 3, end: 5, tags: ['verb phrase'] },
    { begin: 3, end: 4, tags: ['verb'] },
    { begin: 4, end: 5, tags: ['subject complement'] },
    { begin: 6, end: 11, tags: ['independent clause'] },
    { begin: 6, end: 7, tags: ['subject'] },
    { begin: 7, end: 8, tags: ['verb'] },
    { begin: 8, end: 11, tags: ['noun phrase', 'object'] },
    { begin: 9, end: 10, tags: ['comparative adjective'] },
  ];
  const perfectSpans = [
    { begin: 0, end: 2, tags: ['subject', 'noun phrase'] },
    { begin: 2, end: 6, tags: ['verb phrase'] },
    { begin: 2, end: 4, tags: ['verb'] },
    { begin: 2, end: 3, tags: ['perfect auxiliary'] },
    { begin: 3, end: 4, tags: ['verb', 'past participle'] },
    {
      begin: 4,
      end: 6,
      tags: [
        'subject complement',
        'adjectival phrase',
        'comparative adjective',
      ],
    },
  ];
  await assertAnalysisSpans(context, [
    {
      sentence: 'Because the trail was steep , Maya chose the slower route .',
      spans: trailSpans,
      modelSpans: [
        ...trailSpans.slice(0, 3),
        { begin: 3, end: 5, tags: ['verb'] },
        ...trailSpans.slice(5, -1),
        {
          begin: 9,
          end: 10,
          tags: ['adjectival phrase', 'comparative adjective'],
        },
      ],
    },
    {
      sentence: 'The path has become more dangerous .',
      spans: perfectSpans,
      modelSpans: [
        perfectSpans[0],
        { begin: 2, end: 6, tags: ['verb phrase', 'verb'] },
        ...perfectSpans.slice(2),
      ],
    },
    {
      sentence: 'She runs faster and takes the better route .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { begin: 2, end: 3, tags: ['adverb'] },
        { begin: 4, end: 5, tags: ['verb'] },
        { begin: 5, end: 8, tags: ['noun phrase', 'object'] },
        { begin: 6, end: 7, tags: ['comparative adjective'] },
      ],
    },
  ]);
});

test('distinguishes a perfect participle from the same verb in the simple past', async (context) => {
  const subject = { begin: 0, end: 3, tags: ['subject', 'noun phrase'] };
  const inTheKitchen = [
    { begin: 5, end: 8, tags: ['adverbial', 'prepositional phrase'] },
    { begin: 6, end: 8, tags: ['noun phrase', 'prepositional object'] },
  ];
  const perfectSpans = [
    subject,
    { begin: 3, end: 5, tags: ['verb'] },
    { begin: 3, end: 4, tags: ['perfect auxiliary'] },
    { begin: 4, end: 5, tags: ['verb', 'past participle'] },
    ...inTheKitchen,
    { begin: 8, end: 10, tags: ['adverbial', 'prepositional phrase'] },
    { begin: 9, end: 10, tags: ['prepositional object'] },
  ];
  await assertAnalysisSpans(context, [
    {
      sentence: 'A fresh scent has lingered in the kitchen since breakfast .',
      spans: perfectSpans,
      modelSpans: perfectSpans.map((span) =>
        span.begin === 4 ? { ...span, tags: ['verb'] } : span,
      ),
    },
    {
      sentence: 'A fresh scent lingered in the kitchen .',
      spans: [
        subject,
        { begin: 3, end: 4, tags: ['verb'] },
        ...inTheKitchen.map(({ begin, end, tags }) => ({
          begin: begin - 1,
          end: end - 1,
          tags,
        })),
      ],
    },
    {
      sentence: "She'd already left .",
      spans: [
        { begin: 0, end: 1, tags: ['subject', 'perfect auxiliary'] },
        { begin: 1, end: 2, tags: ['adverbial', 'adverb'] },
        { begin: 2, end: 3, tags: ['verb', 'past participle'] },
      ],
    },
    {
      sentence: 'She was invited .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 3, tags: ['verb'] },
        { begin: 1, end: 2, tags: ['passive auxiliary'] },
        { begin: 2, end: 3, tags: ['verb', 'past participle'] },
      ],
    },
    {
      sentence: 'She has been studying .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 4, tags: ['verb'] },
        { begin: 1, end: 2, tags: ['perfect auxiliary'] },
        { begin: 2, end: 3, tags: ['progressive auxiliary'] },
        { begin: 3, end: 4, tags: ['verb'] },
      ],
    },
  ]);
});

test('separates adjective heads, stranded prepositions, and full infinitival complements', async (context) => {
  const mainClause = [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 2, tags: ['do-support auxiliary'] },
    { begin: 2, end: 3, tags: ['adverb'] },
    { begin: 3, end: 4, tags: ['verb'] },
  ];
  const infinitive = { begin: 4, end: 6, tags: ['to-infinitive'] };
  const read = { begin: 2, end: 4, tags: ['to-infinitive'] };
  const theBook = { begin: 4, end: 6, tags: ['object', 'noun phrase'] };
  const indirectQuestion = [
    { begin: 6, end: 12, tags: ['object', 'noun clause'] },
    {
      begin: 6,
      end: 7,
      tags: ['interrogative pronoun', 'prepositional object'],
    },
    { begin: 7, end: 9, tags: ['subject', 'noun phrase'] },
    { begin: 9, end: 10, tags: ['verb'] },
    { begin: 10, end: 12, tags: ['subject complement', 'adjectival phrase'] },
    { begin: 10, end: 11, tags: ['adjective'] },
    { begin: 11, end: 12, tags: ['preposition'] },
  ];
  const afraidSpans = [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 2, tags: ['verb'] },
    { begin: 2, end: 7, tags: ['object', 'noun clause'] },
    {
      begin: 2,
      end: 3,
      tags: ['interrogative pronoun', 'prepositional object'],
    },
    { begin: 3, end: 4, tags: ['subject'] },
    { begin: 4, end: 5, tags: ['verb'] },
    { begin: 5, end: 7, tags: ['subject complement', 'adjectival phrase'] },
    { begin: 5, end: 6, tags: ['adjective'] },
    { begin: 6, end: 7, tags: ['preposition'] },
  ];
  await assertAnalysisSpans(context, [
    {
      sentence: 'I do not want to know what that character is capable of !',
      spans: [
        ...mainClause,
        { begin: 4, end: 12, tags: ['object', 'infinitive phrase'] },
        infinitive,
        ...indirectQuestion,
      ],
      modelSpans: [
        ...mainClause,
        {
          ...infinitive,
          tags: ['object', 'infinitive phrase', 'to-infinitive'],
        },
        ...indirectQuestion,
      ],
    },
    {
      sentence: 'She is capable of solving the problem .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { begin: 2, end: 7, tags: ['subject complement', 'adjectival phrase'] },
        { begin: 2, end: 3, tags: ['adjective'] },
        { begin: 3, end: 7, tags: ['prepositional phrase'] },
        { begin: 3, end: 4, tags: ['preposition'] },
        { begin: 4, end: 7, tags: ['prepositional object', 'gerund phrase'] },
        { begin: 4, end: 5, tags: ['gerund'] },
        { begin: 5, end: 7, tags: ['object', 'noun phrase'] },
      ],
    },
    {
      sentence: 'I want to read the book .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { begin: 2, end: 6, tags: ['object', 'infinitive phrase'] },
        read,
        theBook,
      ],
      modelSpans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 2, tags: ['verb'] },
        { ...read, tags: ['object', 'infinitive phrase', 'to-infinitive'] },
        theBook,
      ],
    },
    {
      sentence: 'I know what she is afraid of .',
      spans: afraidSpans,
      modelSpans: [
        ...afraidSpans
          .slice(0, -1)
          .map((span) =>
            span.tags.includes('noun clause') ? { ...span, end: 8 } : span,
          ),
        { begin: 6, end: 7, tags: ['prepositional phrase', 'preposition'] },
      ],
    },
  ]);
});

test('trims terminal punctuation from nested complements without accepting crossing spans', async (context) => {
  const spans = [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 2, tags: ['verb'] },
    { begin: 2, end: 5, tags: ['object', 'infinitive phrase'] },
    { begin: 2, end: 4, tags: ['to-infinitive'] },
    {
      begin: 4,
      end: 5,
      tags: ['subject complement', 'adjectival phrase', 'adjective'],
    },
  ];
  await assertAnalysisSpans(context, [
    {
      sentence: 'I want to be happy .',
      spans,
      modelSpans: [
        ...spans.slice(0, 2),
        { ...spans[2], end: 6 },
        spans[3],
        { begin: 4, end: 6, tags: ['subject complement', 'adjectival phrase'] },
        { begin: 4, end: 5, tags: ['adjective'] },
      ],
    },
    {
      sentence: 'I hope to be happy .',
      spans,
      invalidSpans: [
        { begin: 1, end: 5, tags: ['verb phrase'] },
        ...spans.slice(0, 2),
        { ...spans[2], end: 6 },
        ...spans.slice(3),
      ],
    },
  ]);
});

test('keeps the subject outside inverted verb groups and preserves contiguous verb groups', async (context) => {
  const museumSpans = [
    { begin: 0, end: 1, tags: ['do-support auxiliary'] },
    { begin: 1, end: 3, tags: ['subject', 'noun phrase'] },
    { begin: 3, end: 4, tags: ['verb'] },
    { begin: 4, end: 5, tags: ['adverbial', 'adverb'] },
    { begin: 5, end: 9, tags: ['adverbial', 'prepositional phrase'] },
    { begin: 6, end: 9, tags: ['noun phrase', 'prepositional object'] },
  ];
  const whereSpans = [
    { begin: 0, end: 1, tags: ['adverbial', 'adverb'] },
    { begin: 1, end: 2, tags: ['do-support auxiliary'] },
    { begin: 2, end: 3, tags: ['subject'] },
    { begin: 3, end: 4, tags: ['verb'] },
  ];
  await assertAnalysisSpans(context, [
    {
      sentence: 'Does the museum close early on quiet winter evenings ?',
      spans: museumSpans,
      modelSpans: [
        { begin: 0, end: 5, tags: ['verb phrase'] },
        { begin: 0, end: 4, tags: ['verb'] },
        ...museumSpans,
      ],
    },
    ...[
      ['Do you work here ?', 'do-support auxiliary'],
      ['Can she swim ?', 'modal verb'],
      ['Has he finished ?', 'perfect auxiliary', ['verb', 'past participle']],
    ].map(([sentence, auxiliary, mainVerb = ['verb']]) => {
      const spans = [
        { begin: 0, end: 1, tags: [auxiliary] },
        { begin: 1, end: 2, tags: ['subject'] },
        { begin: 2, end: 3, tags: mainVerb },
      ];
      return {
        sentence,
        spans,
        modelSpans: [{ begin: 0, end: 3, tags: ['verb'] }, ...spans],
      };
    }),
    {
      sentence: 'Where did you go ?',
      spans: whereSpans,
      modelSpans: [{ begin: 1, end: 4, tags: ['verb'] }, ...whereSpans],
    },
    {
      sentence: 'She has finished .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 3, tags: ['verb'] },
        { begin: 1, end: 2, tags: ['perfect auxiliary'] },
        { begin: 2, end: 3, tags: ['verb', 'past participle'] },
      ],
    },
    {
      sentence: 'She can tell who called .',
      spans: [
        { begin: 0, end: 1, tags: ['subject'] },
        { begin: 1, end: 5, tags: ['verb phrase'] },
        { begin: 1, end: 2, tags: ['modal verb'] },
        { begin: 2, end: 3, tags: ['verb'] },
        { begin: 3, end: 5, tags: ['noun clause'] },
        { begin: 3, end: 4, tags: ['subject'] },
        { begin: 4, end: 5, tags: ['verb'] },
      ],
    },
  ]);
});

function taggedSpans({ begin, end, constituents, children }) {
  const tags = constituents.map(({ label }) => label);
  return [
    ...(tags.length ? [{ begin, end, tags }] : []),
    ...children.flatMap(taggedSpans),
  ];
}

async function assertAnalysisSpans(context, cases) {
  const outputs = new Map(
    cases.map(({ sentence, spans, modelSpans, invalidSpans }) => [
      sentence,
      invalidSpans
        ? [invalidSpans, modelSpans ?? spans]
        : [modelSpans ?? spans],
    ]),
  );
  const baseURL = await startApp(context, {
    redis: {
      hget: async () => 'test-analysis',
      hmget: async () => analysisPromptValues,
      eval: async () => 1,
    },
    createModel: () => ({
      invoke: async ([, input]) => ({
        response_metadata: { finish_reason: 'stop' },
        text: JSON.stringify({
          spans: outputs.get(JSON.parse(input.text).join(' ')).shift(),
        }),
      }),
    }),
  });

  for (const { sentence, spans } of cases) {
    const response = await fetch(`${baseURL}/analyzer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'fast-ft', sentence: sentence.split(' ') }),
    });
    assert.equal(response.status, 200, sentence);
    assert.equal(outputs.get(sentence).length, 0, sentence);
    assert.deepEqual(
      taggedSpans((await response.json()).rootSegment),
      spans,
      sentence,
    );
  }
}
