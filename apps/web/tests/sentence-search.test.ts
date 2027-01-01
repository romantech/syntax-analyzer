import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  filterAnalysesByQuery,
  normalizeSentenceSearchQuery,
} from '../src/features/syntax-editor/helpers/sentence-search.ts';
import type { TAnalysis } from '../src/features/syntax-editor/types/analysis';

function makeAnalysis(
  id: string,
  sentence: string[],
  source: 'user' | 'sample' = 'user',
): TAnalysis {
  return {
    id,
    source,
    sentence,
    createdAt: '2026-12-01T00:00:00.000Z',
    rootSegment: {
      id: 1,
      begin: 0,
      end: sentence.length,
      constituents: [],
      children: [],
    },
    isAnalyzedByGPT: false,
  };
}

test('화면에 표시하는 tokenJoiner 원문 기준으로 대소문자와 앞뒤 공백을 무시하고 부분 일치 검색한다', () => {
  const analyses = [
    makeAnalysis('first', ['While', 'eating', ',', 'I', 'noticed', 'a', 'bird', '.']),
    makeAnalysis('second', ['It', '’', 's', 'a', 'well', '-', 'known', 'fact', '.']),
    makeAnalysis('third', ['She', 'said', ',', '"', 'Keep', 'going', '!', '"']),
  ];

  assert.deepEqual(
    filterAnalysesByQuery(analyses, '  EATING, i  ').map(({ analysis }) => analysis.id),
    ['first'],
  );
  assert.deepEqual(
    filterAnalysesByQuery(analyses, 'WELL-KNOWN').map(({ analysis }) => analysis.id),
    ['second'],
  );
  assert.deepEqual(
    filterAnalysesByQuery(analyses, '"keep going!"').map(({ analysis }) => analysis.id),
    ['third'],
  );
});

test('검색어가 비어 있거나 공백뿐이면 전체 목록을 원래 순서와 인덱스로 반환한다', () => {
  const analyses = [
    makeAnalysis('a', ['First', 'sentence', '.']),
    makeAnalysis('b', ['Second', 'sentence', '.']),
  ];

  assert.equal(normalizeSentenceSearchQuery('   \t\n '), '');
  assert.deepEqual(
    filterAnalysesByQuery(analyses, '   ').map(({ analysis, originalIndex }) => ({
      id: analysis.id,
      originalIndex,
    })),
    [
      { id: 'a', originalIndex: 0 },
      { id: 'b', originalIndex: 1 },
    ],
  );
});

test('목록 뒤쪽 문장을 검색해도 원래 순서와 원본 배열 인덱스를 보존한다', () => {
  const analyses = Array.from({ length: 15 }, (_, index) =>
    makeAnalysis(
      `sample-${index}`,
      index === 3
        ? ['A', 'quiet', 'harbor', 'waits', '.']
        : index === 14
          ? ['The', 'harbor', 'lights', 'glow', '.']
          : ['Ordinary', 'sentence', `${index}`, '.'],
      'sample',
    ),
  );
  const snapshot = structuredClone(analyses);

  const matched = filterAnalysesByQuery(analyses, 'harbor');

  assert.deepEqual(
    matched.map(({ analysis, originalIndex }) => ({ id: analysis.id, originalIndex })),
    [
      { id: 'sample-3', originalIndex: 3 },
      { id: 'sample-14', originalIndex: 14 },
    ],
  );
  assert.deepEqual(filterAnalysesByQuery(analyses, 'nonexistent'), []);
  assert.deepEqual(analyses, snapshot);
});
