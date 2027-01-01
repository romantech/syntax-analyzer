import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getInitialLanguage,
  getLanguageFromPathname,
  getSuggestedLanguage,
  localizePath,
  matchBrowserLanguage,
  stripLanguagePrefix,
} from '../src/i18n/languages.ts';

test('URL 언어 프리픽스가 저장된 언어보다 우선한다', () => {
  assert.equal(getInitialLanguage('/en', 'ko'), 'en');
  assert.equal(getInitialLanguage('/ja/analyzer', 'en'), 'ja');
  assert.equal(getInitialLanguage('/zh-Hans/editor/sample/1', 'ko'), 'zh-Hans');
  assert.equal(getInitialLanguage('/zh-hans/analyzer', null), 'zh-Hans');
});

test('프리픽스가 없는 경로는 저장된 언어를 따르고 없으면 한국어를 기본값으로 사용한다', () => {
  assert.equal(getInitialLanguage('/', null), 'ko');
  assert.equal(getInitialLanguage('/analyzer', null), 'ko');
  assert.equal(getInitialLanguage('/analyzer', 'en'), 'en');
  assert.equal(getInitialLanguage('/editor', 'fr'), 'ko');
});

test('경로에서 언어 프리픽스를 추출·제거·적용한다', () => {
  assert.equal(getLanguageFromPathname('/'), null);
  assert.equal(getLanguageFromPathname('/ko/analyzer'), null);
  assert.equal(getLanguageFromPathname('/english'), null);
  assert.equal(getLanguageFromPathname('/en/analyzer'), 'en');

  assert.equal(stripLanguagePrefix('/en'), '/');
  assert.equal(stripLanguagePrefix('/en/analyzer'), '/analyzer');
  assert.equal(stripLanguagePrefix('/ko/editor/sample/1'), '/editor/sample/1');
  assert.equal(stripLanguagePrefix('/analyzer'), '/analyzer');

  assert.equal(localizePath('/', 'ko'), '/');
  assert.equal(localizePath('/', 'en'), '/en');
  assert.equal(localizePath('/analyzer?generate=1', 'en'), '/en/analyzer?generate=1');
  assert.equal(localizePath('/en/editor/sample/1', 'ja'), '/ja/editor/sample/1');
  assert.equal(localizePath('/zh-Hans/analyzer', 'ko'), '/analyzer');
});

test('브라우저 언어와 현재 페이지 언어가 다르고 미선택·미닫힘일 때만 언어 제안을 반환한다', () => {
  assert.equal(matchBrowserLanguage(['fr-FR', 'en-GB', 'ja-JP']), 'en');
  assert.equal(matchBrowserLanguage(['zh-CN', 'en-US']), 'zh-Hans');
  assert.equal(matchBrowserLanguage(['zh-Hans-SG']), 'zh-Hans');
  assert.equal(matchBrowserLanguage(['zh-Hant-TW', 'ja-JP']), 'ja');
  assert.equal(matchBrowserLanguage(['zh-TW', 'fr-FR']), null);

  assert.equal(getSuggestedLanguage('ko', null, false, ['en-US']), 'en');
  assert.equal(getSuggestedLanguage('en', null, false, ['ko-KR']), 'ko');
  assert.equal(getSuggestedLanguage('ko', null, false, ['ko-KR', 'en-US']), null);
  assert.equal(getSuggestedLanguage('ko', 'ko', false, ['en-US']), null);
  assert.equal(getSuggestedLanguage('ko', null, true, ['en-US']), null);
  assert.equal(getSuggestedLanguage('ko', null, false, ['fr-FR']), null);
});
