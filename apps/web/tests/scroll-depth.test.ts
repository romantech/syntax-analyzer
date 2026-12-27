import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scrollDepthProperties, updateScrollState } from '../src/lib/scroll-depth.ts';

test('화면에 전부 들어오는 페이지는 스크롤 비율과 콘텐츠 비율을 모두 1로 계산한다', () => {
  const exactFit = updateScrollState(undefined, {
    scrollY: 0,
    clientHeight: 800,
    scrollHeight: 800,
  });
  assert.deepEqual(scrollDepthProperties(exactFit), {
    $prev_pageview_max_scroll_percentage: 1,
    $prev_pageview_max_content_percentage: 1,
  });

  // 1px subpixel overflow still counts as 100% scroll while keeping exact content ratio.
  const subpixelFit = updateScrollState(undefined, {
    scrollY: 0,
    clientHeight: 800,
    scrollHeight: 801,
  });
  assert.deepEqual(scrollDepthProperties(subpixelFit), {
    $prev_pageview_max_scroll_percentage: 1,
    $prev_pageview_max_content_percentage: 800 / 801,
  });
});

test('긴 페이지에서 최대 도달 깊이를 유지하고 위로 돌아와도 줄어들지 않는다', () => {
  let state = updateScrollState(undefined, {
    scrollY: 0,
    clientHeight: 700,
    scrollHeight: 2800,
  });
  assert.deepEqual(scrollDepthProperties(state), {
    $prev_pageview_max_scroll_percentage: 0,
    $prev_pageview_max_content_percentage: 0.25,
  });

  state = updateScrollState(state, {
    scrollY: 1400,
    clientHeight: 700,
    scrollHeight: 2800,
  });
  // Scroll back to top: maximum depth must stay at section 3.
  state = updateScrollState(state, {
    scrollY: 0,
    clientHeight: 700,
    scrollHeight: 2800,
  });
  assert.deepEqual(scrollDepthProperties(state), {
    $prev_pageview_max_scroll_percentage: 1400 / 2100,
    $prev_pageview_max_content_percentage: 0.75,
  });

  // Subpixel bottom scroll rounds up to 1 and clamps within [0, 1].
  state = updateScrollState(state, {
    scrollY: 2099.4,
    clientHeight: 700,
    scrollHeight: 2800,
  });
  assert.deepEqual(scrollDepthProperties(state), {
    $prev_pageview_max_scroll_percentage: 1,
    $prev_pageview_max_content_percentage: 1,
  });
});

test('유효하지 않은 치수는 무시하고 측정값이 없으면 속성을 생략한다', () => {
  assert.equal(scrollDepthProperties(undefined), undefined);
  const ignored = updateScrollState(undefined, {
    scrollY: 0,
    clientHeight: 0,
    scrollHeight: 0,
  });
  assert.equal(scrollDepthProperties(ignored), undefined);

  const clamped = updateScrollState(undefined, {
    scrollY: -20,
    clientHeight: 500,
    scrollHeight: 1500,
  });
  assert.deepEqual(scrollDepthProperties(clamped), {
    $prev_pageview_max_scroll_percentage: 0,
    $prev_pageview_max_content_percentage: 500 / 1500,
  });
});
