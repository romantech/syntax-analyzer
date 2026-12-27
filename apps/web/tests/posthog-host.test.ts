import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POSTHOG_EU_INGESTION_HOST, resolvePostHogHost } from '../src/lib/posthog-host.ts';

test('직접 EU 호스트는 프록시 표시 없이 허용한다', () => {
  assert.deepEqual(
    resolvePostHogHost('https://eu.i.posthog.com', 'syntax-analyzer.romantech.net'),
    { apiHost: POSTHOG_EU_INGESTION_HOST },
  );
  assert.deepEqual(
    resolvePostHogHost('  https://EU.I.POSTHOG.COM/  ', 'syntax-analyzer.romantech.net'),
    { apiHost: POSTHOG_EU_INGESTION_HOST },
  );
});

test('같은 상위 도메인의 자체 HTTPS 프록시 서브도메인을 허용하고 customApiHost를 반환한다', () => {
  assert.deepEqual(resolvePostHogHost('https://e.romantech.net', 'syntax-analyzer.romantech.net'), {
    apiHost: 'https://e.romantech.net',
    customApiHost: 'https://e.romantech.net',
  });
  assert.deepEqual(
    resolvePostHogHost(' https://M.ROMANTECH.NET/ ', 'syntax-analyzer.romantech.net'),
    {
      apiHost: 'https://m.romantech.net',
      customApiHost: 'https://m.romantech.net',
    },
  );
  assert.deepEqual(resolvePostHogHost('https://e.example.com', 'example.com'), {
    apiHost: 'https://e.example.com',
    customApiHost: 'https://e.example.com',
  });
});

test('US 호스트, 앱 자신, 타사·공용 호스팅, 비HTTPS·경로 포함 주소는 거부한다', () => {
  const rejected: Array<[string | undefined, string]> = [
    [undefined, 'syntax-analyzer.romantech.net'],
    ['', 'syntax-analyzer.romantech.net'],
    ['not-a-url', 'syntax-analyzer.romantech.net'],
    ['https://us.i.posthog.com', 'syntax-analyzer.romantech.net'],
    ['https://app.posthog.com', 'syntax-analyzer.romantech.net'],
    ['https://eu.posthog.com', 'syntax-analyzer.romantech.net'],
    ['https://eu-assets.i.posthog.com', 'syntax-analyzer.romantech.net'],
    ['https://syntax-analyzer.romantech.net', 'syntax-analyzer.romantech.net'],
    ['https://romantech.net', 'syntax-analyzer.romantech.net'],
    ['https://evil.example', 'syntax-analyzer.romantech.net'],
    ['https://e.romantech.net', 'syntax-analyzer-preview.vercel.app'],
    ['https://other.vercel.app', 'syntax-analyzer-preview.vercel.app'],
    ['https://e.romantech.net', 'localhost'],
    ['http://e.romantech.net', 'syntax-analyzer.romantech.net'],
    ['https://e.romantech.net/ingest', 'syntax-analyzer.romantech.net'],
    ['https://e.romantech.net/?a=1', 'syntax-analyzer.romantech.net'],
    ['https://e.romantech.net/#hash', 'syntax-analyzer.romantech.net'],
    ['https://e.romantech.net:8443', 'syntax-analyzer.romantech.net'],
    ['https://user:pass@e.romantech.net', 'syntax-analyzer.romantech.net'],
    ['https://e.romantech.net./', 'syntax-analyzer.romantech.net'],
    ['https://127.0.0.1', '127.0.0.1'],
  ];

  for (const [rawHost, pageHostname] of rejected) {
    assert.equal(
      resolvePostHogHost(rawHost, pageHostname),
      null,
      `Expected ${String(rawHost)} on ${pageHostname} to be rejected`,
    );
  }
});
