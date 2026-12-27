import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SYNTAX_CONSTITUENTS } from '../src/features/syntax-editor/data/syntax-constituents.ts';
import {
  collectVisibleExportSegments,
  computeExportImageLayout,
  createExportImageFilename,
  resolveSafeExportScale,
  type VisibleExportSegment,
  wrapText,
} from '../src/features/syntax-editor/helpers/export-image-layout.ts';
import { getLearningSegment } from '../src/features/syntax-editor/helpers/learning-tags.ts';
import { getOverviewDetails } from '../src/features/syntax-editor/helpers/overview-details.ts';
import type { TSegment } from '../src/features/syntax-editor/types/analysis.ts';

let nextId = 0;

function createSegment(
  begin: number,
  end: number,
  labels: string[],
  children: TSegment[] = [],
): TSegment {
  return {
    id: ++nextId,
    begin,
    end,
    constituents: labels.map((label) => {
      const tag = SYNTAX_CONSTITUENTS.find((entry) => entry.label === label);
      assert.ok(tag, label);
      const type = tag.type === 'token' && end - begin > 1 ? 'token-group' : tag.type;
      return { ...tag, type, id: ++nextId };
    }),
    children,
  };
}

const monospaceMeasure = (charWidth: number) => (text: string) =>
  Array.from(text).length * charWidth;

test('collectVisibleExportSegments는 현재 펼침 상태와 약칭 설정을 그대로 반영한다', () => {
  const sentence = ['If', 'I', 'am', 'late', ',', 'our', 'cafe', 'holds', 'it', '.'];
  const clause = createSegment(
    0,
    4,
    ['adverbial clause'],
    [
      createSegment(0, 1, ['conjunction']),
      createSegment(1, 2, ['subject']),
      createSegment(2, 3, ['verb']),
      createSegment(3, 4, ['subject complement']),
    ],
  );
  const subject = createSegment(5, 7, ['subject', 'noun phrase']);
  const verb = createSegment(7, 8, ['verb']);
  const object = createSegment(8, 9, ['direct object']);
  const root = createSegment(0, sentence.length, [], [clause, subject, verb, object]);

  const learning = getLearningSegment(root, sentence);
  const collapsed = getOverviewDetails(learning, new Set());
  const collapsedVisible = collectVisibleExportSegments(learning, collapsed, (tag) => tag.label);

  assert.deepEqual(
    collapsedVisible.map((item) => item.tags.map((tag) => tag.label)),
    [['adverbial'], ['subject'], ['verb'], ['direct object']],
  );

  const expandedAll = getOverviewDetails(learning, new Set(), true);
  const expandedAbbr = collectVisibleExportSegments(
    learning,
    expandedAll,
    (tag) => tag.abbreviation,
  );
  assert.ok(
    expandedAbbr.some(
      (item) =>
        item.begin === 0 &&
        item.end === 4 &&
        item.tags.map((tag) => tag.label).join(',') === 'advl,adv.cl',
    ),
  );
  assert.ok(
    expandedAbbr.some(
      (item) =>
        item.begin === 5 &&
        item.end === 7 &&
        item.tags.map((tag) => tag.label).join(',') === 's,n.phr',
    ),
  );
  assert.ok(
    expandedAbbr.some(
      (item) => item.begin === 3 && item.end === 4 && item.tags[0].label === 's.c.',
    ),
  );
});

test('긴 문장 자동 줄바꿈은 중첩 절을 열린 연결선으로 분할하고 라벨을 중복 배치하지 않는다', () => {
  const tokens = [
    'Although',
    'the',
    'research',
    'team',
    'carefully',
    'reviewed',
    'every',
    'report',
    'before',
    'the',
    'deadline',
    ',',
    'they',
    'found',
    'subtle',
    'errors',
    '.',
  ];
  const segments: VisibleExportSegment[] = [
    { id: 1, begin: 0, end: 11, tags: [{ label: '부사절', type: 'clause' }] },
    { id: 2, begin: 1, end: 4, tags: [{ label: '주어', type: 'token-group' }] },
    { id: 3, begin: 8, end: 11, tags: [{ label: '전치사구', type: 'phrase' }] },
    { id: 4, begin: 12, end: 13, tags: [{ label: '주어', type: 'token' }] },
    { id: 5, begin: 13, end: 14, tags: [{ label: '동사', type: 'token' }] },
    { id: 6, begin: 14, end: 16, tags: [{ label: '직접 목적어', type: 'token-group' }] },
  ];

  const wrapped = computeExportImageLayout({
    tokens,
    segments,
    layoutMode: 'wrap',
    maxContentWidth: 420,
    measureToken: monospaceMeasure(14),
    measureLabel: monospaceMeasure(10),
    measureTranslation: monospaceMeasure(12),
  });

  assert.ok(wrapped.lines.length >= 2);
  // Every token must appear once in order without loss.
  assert.deepEqual(
    wrapped.lines.flatMap((line) => line.tokens.map((token) => token.token)),
    tokens,
  );

  // The adverbial clause spanning a break should have open connectors and exactly one pill.
  const clauseFragments = wrapped.lines.flatMap((line) =>
    line.segments.filter((segment) => segment.id === 1),
  );
  assert.ok(clauseFragments.length >= 2);
  assert.equal(clauseFragments[0].startsHere, true);
  assert.equal(clauseFragments[0].endsHere, false);
  assert.equal(clauseFragments.at(-1)?.startsHere, false);
  assert.equal(clauseFragments.at(-1)?.endsHere, true);
  assert.equal(clauseFragments.filter((fragment) => fragment.pill !== null).length, 1);

  const single = computeExportImageLayout({
    tokens,
    segments,
    layoutMode: 'single',
    maxContentWidth: 420,
    measureToken: monospaceMeasure(14),
    measureLabel: monospaceMeasure(10),
    measureTranslation: monospaceMeasure(12),
  });
  assert.equal(single.lines.length, 1);
  assert.ok(single.width > wrapped.width);
});

test('인접하고 중첩된 긴 태그 라벨은 서로 겹치지 않고 카드 영역 안에 배치된다', () => {
  const tokens = ['A', 'big', 'cat', 'ran', '.'];
  const segments: VisibleExportSegment[] = [
    {
      id: 1,
      begin: 0,
      end: 3,
      tags: [
        { label: 'subject', type: 'token-group' },
        { label: 'noun phrase', type: 'phrase' },
      ],
    },
    { id: 2, begin: 0, end: 1, tags: [{ label: 'determiner', type: 'token' }] },
    { id: 3, begin: 1, end: 2, tags: [{ label: 'comparative adjective', type: 'token' }] },
    { id: 4, begin: 2, end: 3, tags: [{ label: 'prepositional object', type: 'token' }] },
    { id: 5, begin: 3, end: 4, tags: [{ label: 'verb', type: 'token' }] },
  ];

  const layout = computeExportImageLayout({
    tokens,
    segments,
    layoutMode: 'wrap',
    maxContentWidth: 520,
    measureToken: monospaceMeasure(12),
    measureLabel: monospaceMeasure(9),
    measureTranslation: monospaceMeasure(11),
  });

  const pills = layout.lines.flatMap((line) =>
    line.segments.flatMap((segment) => (segment.pill ? [{ lineY: line.y, ...segment.pill }] : [])),
  );
  assert.equal(pills.length, segments.length);

  for (const pill of pills) {
    assert.ok(pill.left >= 0, 'pill must not clip on the left');
    assert.ok(pill.left + pill.width <= layout.contentWidth, 'pill must not clip on the right');
  }

  for (let i = 0; i < pills.length; i++) {
    for (let j = i + 1; j < pills.length; j++) {
      const a = pills[i];
      const b = pills[j];
      if (a.lineY !== b.lineY) continue;
      const overlapsX = a.left < b.left + b.width && a.left + a.width > b.left;
      const overlapsY = a.top < b.top + b.height && a.top + a.height > b.top;
      assert.equal(overlapsX && overlapsY, false, 'pills must never overlap');
    }
  }

  // Multi-tag wide label over short span stacks into multiple rows.
  const multiTagSegment = layout.lines[0].segments.find((segment) => segment.id === 1);
  assert.ok(multiTagSegment?.pill && multiTagSegment.pill.rows.length === 2);

  // Outer bracket line must stay strictly below every nested child pill.
  for (const childId of [2, 3, 4]) {
    const childPill = layout.lines[0].segments.find((segment) => segment.id === childId)?.pill;
    assert.ok(childPill);
    assert.ok(
      multiTagSegment.bracketY > childPill.top + childPill.height,
      'outer bracket must clear nested child pills',
    );
  }
});

test('내부 마침표가 있는 토큰은 앞 단어와 붙지 않고 순수 문장부호만 붙는다', () => {
  const tokens = ['In', 'the', 'U.S.', ',', 'pi', 'is', '3.14', '.'];
  const layout = computeExportImageLayout({
    tokens,
    segments: [],
    layoutMode: 'single',
    measureToken: monospaceMeasure(10),
    measureLabel: monospaceMeasure(8),
    measureTranslation: monospaceMeasure(10),
  });

  const lineTokens = layout.lines[0].tokens;
  const theToken = lineTokens[1];
  const usToken = lineTokens[2];
  const commaToken = lineTokens[3];
  const isToken = lineTokens[5];
  const piValueToken = lineTokens[6];
  const periodToken = lineTokens[7];

  assert.ok(usToken.x > theToken.x + theToken.width, 'space before U.S.');
  assert.equal(commaToken.x, usToken.x + usToken.width, 'no space before comma');
  assert.ok(piValueToken.x > isToken.x + isToken.width, 'space before 3.14');
  assert.equal(periodToken.x, piValueToken.x + piValueToken.width, 'no space before period');
});

test('공백이 없는 일본어·중국어 번역도 최대 폭 안에서 줄바꿈된다', () => {
  const japanese =
    '研究チームは締め切り前にすべての報告書を慎重に確認したが、最終付録に細かな誤りを見つけた。';
  const measure = monospaceMeasure(14);
  const lines = wrapText(japanese, 200, measure);

  assert.ok(lines.length >= 3);
  assert.equal(lines.join(''), japanese);
  for (const line of lines) {
    assert.ok(measure(line) <= 200);
  }
});

test('레티나 고화질 기본 배율, 모바일 캔버스 한도 클램핑, 안전한 PNG 파일명을 보장한다', () => {
  assert.equal(resolveSafeExportScale(800, 400), 3);
  const clamped = resolveSafeExportScale(3200, 400, 3, 6144, 16_000_000);
  assert.ok(clamped < 3 && Math.ceil(3200 * clamped) <= 6144);
  const areaClamped = resolveSafeExportScale(2000, 2000, 3, 6144, 16_000_000);
  assert.ok(areaClamped <= 2 && Math.ceil(2000 * areaClamped) ** 2 <= 16_000_000);

  const filename = createExportImageFilename(
    ['If', 'I', 'am', 'late', ',', 'our', 'cafe', 'holds', 'it', '.'],
    new Date(2026, 11, 27),
  );
  assert.equal(filename, 'syntax-analyzer-if-i-am-late-our-20261227.png');
  assert.equal(
    createExportImageFilename(['...', '?!'], new Date(2026, 0, 5)),
    'syntax-analyzer-20260105.png',
  );
});
