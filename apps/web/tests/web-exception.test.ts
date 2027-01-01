import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exceptionProperties } from '../src/lib/web-exception.ts';

const ORIGIN = 'https://syntax-analyzer.romantech.net';
const CHUNK_FILE = `${ORIGIN}/assets/app-12345678.js`;
const CHUNK_ID = '01234567-89ab-4cde-8123-456789abcdef';
const PROD_CONTEXT = {
  origin: ORIGIN,
  chunkIds: {
    [`Error\n    at ${CHUNK_FILE}:1:2`]: CHUNK_ID,
    [`@${ORIGIN}/assets/CanaryId-12345678.js:1:2`]: 'CanaryChunk',
  },
};

test('표준 오류·DOMException·메커니즘을 분류하고 민감한 정보와 미등록 프레임을 제외한다', () => {
  const error = new TypeError('CanarySentence', {
    cause: new AggregateError([new Error('CanaryResult')], 'CanaryCause'),
  });
  error.stack = [
    'TypeError: CanaryMessage',
    `    at CanaryFunction (${CHUNK_FILE}?CanaryQuery#CanaryHash:12:34)`,
    `CanaryCaller@${CHUNK_FILE}:5:6`,
    `@${ORIGIN}/editor/user/CanaryId:1:2`,
    `@${ORIGIN}/assets/CanaryId-12345678.js:1:2`,
    '    at https://example.org/assets/CanaryRemote-12345678.js:1:2',
  ].join('\n');

  const payload = exceptionProperties(
    { error, handled: false, mechanism: 'onerror' },
    PROD_CONTEXT,
  );
  assert.ok(payload);
  assert.equal(JSON.stringify(payload).includes('Canary'), false);
  assert.deepEqual(payload, {
    $exception_level: 'error',
    $exception_list: [
      {
        type: 'TypeError',
        value: '[redacted]',
        mechanism: { type: 'onerror', handled: false },
        stacktrace: {
          type: 'raw',
          frames: [
            {
              platform: 'web:javascript',
              function: '?',
              filename: CHUNK_FILE,
              chunk_id: CHUNK_ID,
              lineno: 5,
              colno: 6,
              in_app: true,
            },
            {
              platform: 'web:javascript',
              function: '?',
              filename: CHUNK_FILE,
              chunk_id: CHUNK_ID,
              lineno: 12,
              colno: 34,
              in_app: true,
            },
          ],
        },
      },
    ],
  });

  const domError = new DOMException('CanaryMessage', 'CanaryCustomName');
  Object.defineProperty(domError, 'stack', { value: `fn@${CHUNK_FILE}:3:4` });
  const domPayload = exceptionProperties(
    { error: domError, handled: false, mechanism: 'onunhandledrejection' },
    PROD_CONTEXT,
  );
  assert.ok(domPayload);
  assert.equal(JSON.stringify(domPayload).includes('Canary'), false);
  assert.deepEqual(domPayload.$exception_list[0], {
    type: 'DOMException',
    value: '[redacted]',
    mechanism: { type: 'onunhandledrejection', handled: false },
    stacktrace: {
      type: 'raw',
      frames: [
        {
          platform: 'web:javascript',
          function: '?',
          filename: CHUNK_FILE,
          chunk_id: CHUNK_ID,
          lineno: 3,
          colno: 4,
          in_app: true,
        },
      ],
    },
  });

  const customError = Object.assign(new Error('CanaryMessage'), {
    name: 'CanaryName',
    stack: `    at ${CHUNK_FILE}:9:10`,
  });
  const customPayload = exceptionProperties(
    { error: customError, handled: false, mechanism: 'onunhandledrejection' },
    PROD_CONTEXT,
  );
  assert.equal(customPayload?.$exception_list[0].type, 'Error');
  assert.equal(JSON.stringify(customPayload).includes('Canary'), false);
});

test('ErrorEvent에 error 객체가 없어도 등록된 앱 청크 위치가 있으면 프레임을 복원한다', () => {
  const payload = exceptionProperties(
    {
      error: null,
      handled: false,
      mechanism: 'onerror',
      message: 'CanaryMessage',
      location: { filename: `${CHUNK_FILE}?CanaryQuery#CanaryHash`, lineno: 7, colno: 8 },
    },
    PROD_CONTEXT,
  );
  assert.ok(payload);
  assert.equal(JSON.stringify(payload).includes('Canary'), false);
  assert.deepEqual(payload.$exception_list[0], {
    type: 'Error',
    value: '[redacted]',
    mechanism: { type: 'onerror', handled: false },
    stacktrace: {
      type: 'raw',
      frames: [
        {
          platform: 'web:javascript',
          function: '?',
          filename: CHUNK_FILE,
          chunk_id: CHUNK_ID,
          lineno: 7,
          colno: 8,
          in_app: true,
        },
      ],
    },
  });

  // lineno 0 means the browser did not provide a script code position.
  assert.equal(
    exceptionProperties(
      {
        error: null,
        handled: false,
        mechanism: 'onerror',
        message: 'Uncaught error',
        location: { filename: CHUNK_FILE, lineno: 0, colno: 0 },
      },
      PROD_CONTEXT,
    ),
    null,
  );
});

test('브라우저 노이즈, 비-Error 값, 확장·주입 스크립트, 스택 없는 운영 미처리 예외는 제외한다', () => {
  // ResizeObserver loop notifications (including when location is supplied).
  for (const message of [
    'ResizeObserver loop completed with undelivered notifications.',
    'ResizeObserver loop limit exceeded',
  ]) {
    assert.equal(
      exceptionProperties(
        {
          error: null,
          handled: false,
          mechanism: 'onerror',
          message,
          location: { filename: `${ORIGIN}/analyzer`, lineno: 0, colno: 0 },
        },
        PROD_CONTEXT,
      ),
      null,
      message,
    );
    assert.equal(
      exceptionProperties(
        {
          error: null,
          handled: false,
          mechanism: 'onerror',
          message,
          location: { filename: CHUNK_FILE, lineno: 1, colno: 1 },
        },
        PROD_CONTEXT,
      ),
      null,
      `${message} with app location`,
    );
  }

  // Cross-origin Script error and null/non-Error values without app location.
  for (const input of [
    { error: null, handled: false, mechanism: 'onerror' as const, message: 'Script error.' },
    { error: null, handled: false, mechanism: 'onerror' as const, message: '스크립트 오류.' },
    { error: 'CanaryString', handled: false, mechanism: 'onerror' as const },
    { error: undefined, handled: false, mechanism: 'onunhandledrejection' as const },
    { error: 'CanaryRejection', handled: false, mechanism: 'onunhandledrejection' as const },
    { error: { code: 1 }, handled: false, mechanism: 'onunhandledrejection' as const },
  ]) {
    assert.equal(exceptionProperties(input, PROD_CONTEXT), null);
    assert.equal(exceptionProperties(input, { origin: ORIGIN }), null);
  }

  // Browser extensions and injected mobile WebView scripts are dropped even without chunkIds.
  for (const [message, stack, filename] of [
    ['Extension failed', 'at fn (chrome-extension://abc/content.js:1:2)', ''],
    ['Extension failed', '@safari-web-extension://abc/content.js:1:2', ''],
    ['Masked', '@webkit-masked-url://hidden/:1:2', ''],
    ['User script', '@user-script:1:2', ''],
    ['TypeError: window.__gCrWeb is undefined', '', ''],
    ['ReferenceError: __firefox__ is not defined', '', ''],
    ['Vercel script error', '', `${ORIGIN}/_vercel/insights/script.js`],
    ['Third-party script error', '', 'https://cdn.example.org/widget.js'],
  ]) {
    const error = new Error(message);
    error.stack = stack;
    assert.equal(
      exceptionProperties(
        {
          error,
          handled: false,
          mechanism: 'onerror',
          message,
          location: filename ? { filename, lineno: 1, colno: 1 } : undefined,
        },
        { origin: ORIGIN },
      ),
      null,
      message,
    );
  }

  // In production builds with registered chunks, unhandled errors without app frames are dropped.
  const injectedError = new Error('In-app WebView script error');
  injectedError.stack = `global code@${ORIGIN}/:1:42`;
  assert.equal(
    exceptionProperties(
      { error: injectedError, handled: false, mechanism: 'onerror' },
      PROD_CONTEXT,
    ),
    null,
  );

  const stacklessDom = new DOMException('The operation is insecure.', 'SecurityError');
  Object.defineProperty(stacklessDom, 'stack', { value: '' });
  assert.equal(
    exceptionProperties(
      { error: stacklessDom, handled: false, mechanism: 'onunhandledrejection' },
      PROD_CONTEXT,
    ),
    null,
  );
});

test('앱 프레임이 함께 있는 오류와 React 오류 경계가 처리한 오류는 유지한다', () => {
  const mixed = new Error('CanaryMixed');
  mixed.stack = [
    'Error: CanaryMixed',
    '    at wrapped (chrome-extension://abc/inject.js:1:2)',
    `    at appFn (${CHUNK_FILE}:15:20)`,
  ].join('\n');
  const mixedPayload = exceptionProperties(
    { error: mixed, handled: false, mechanism: 'onerror' },
    PROD_CONTEXT,
  );
  assert.ok(mixedPayload);
  assert.equal(mixedPayload.$exception_list[0].stacktrace?.frames.length, 1);
  assert.equal(mixedPayload.$exception_list[0].stacktrace?.frames[0].lineno, 15);

  // React onCaughtError always originates in the app tree even when no chunks are registered.
  const renderError = new RangeError('CanaryRender');
  renderError.stack = '';
  const reactPayload = exceptionProperties(
    { error: renderError, handled: true, mechanism: 'react' },
    PROD_CONTEXT,
  );
  assert.deepEqual(reactPayload, {
    $exception_level: 'error',
    $exception_list: [
      {
        type: 'RangeError',
        value: '[redacted]',
        mechanism: { type: 'react', handled: true },
        stacktrace: undefined,
      },
    ],
  });
});
