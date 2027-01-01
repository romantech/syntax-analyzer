import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { renderPrerenderedHtml } from '../dev/prerender-seo.ts';
import { buildSitemapXml, getPageSeoMetadata, SITE_ORIGIN } from '../src/lib/seo.ts';

test('언어·라우트별 SEO 메타데이터와 canonical, hreflang, robots를 생성한다', () => {
  const koHome = getPageSeoMetadata('/', 'ko');
  assert.equal(koHome.lang, 'ko');
  assert.match(koHome.title, /영어 구문 분석기/);
  assert.equal(koHome.canonicalUrl, `${SITE_ORIGIN}/`);
  assert.equal(koHome.robots, 'index, follow');
  assert.deepEqual(
    koHome.alternates.map((item) => [item.hrefLang, item.href]),
    [
      ['ko', `${SITE_ORIGIN}/`],
      ['en', `${SITE_ORIGIN}/en`],
      ['zh-Hans', `${SITE_ORIGIN}/zh-Hans`],
      ['ja', `${SITE_ORIGIN}/ja`],
      ['x-default', `${SITE_ORIGIN}/en`],
    ],
  );
  const graph = (koHome.structuredData as { '@graph': Array<{ '@type': string }> })['@graph'];
  assert.deepEqual(
    graph.map((node) => node['@type']),
    ['WebSite', 'WebApplication', 'FAQPage'],
  );

  const enAnalyzer = getPageSeoMetadata('/en/analyzer', 'en');
  assert.equal(enAnalyzer.canonicalUrl, `${SITE_ORIGIN}/en/analyzer`);
  assert.match(enAnalyzer.title, /Syntax Analyzer/);

  const sampleEditor = getPageSeoMetadata('/ja/editor/sample/abc', 'ja');
  assert.equal(sampleEditor.canonicalUrl, `${SITE_ORIGIN}/ja/editor`);
  assert.equal(sampleEditor.robots, 'index, follow');

  const userEditor = getPageSeoMetadata('/editor/user/private-id', 'ko');
  assert.equal(userEditor.canonicalUrl, `${SITE_ORIGIN}/editor`);
  assert.equal(userEditor.robots, 'noindex, follow');

  const notFound = getPageSeoMetadata('/does-not-exist', 'ko');
  assert.equal(notFound.page, 'notFound');
  assert.equal(notFound.canonicalUrl, null);
  assert.equal(notFound.robots, 'noindex, nofollow');
  assert.equal(notFound.structuredData, null);
});

test('프리렌더러가 언어별 HTML, 메타태그, JSON-LD, 시맨틱 본문을 생성한다', async () => {
  const template = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(template, /body\s*\{[\s\S]*margin:\s*0;/);
  assert.match(template, /html\.app-booting\s+\.seo-shell\s*\{[\s\S]*display:\s*none/);

  const koHtml = renderPrerenderedHtml(template, '/', 'ko');
  assert.match(koHtml, /<html lang="ko"[^>]*data-seo-home="\/">/);
  assert.match(koHtml, /class="seo-shell seo-shell--home"/);
  assert.match(koHtml, /<title>영어 구문 분석기/);
  assert.match(koHtml, /<link rel="canonical" href="https:\/\/syntax-analyzer\.romantech\.net\/"/);
  assert.match(koHtml, /<section class="seo-hero"><h1><span>AI 영어 구문 분석기<\/span>/);
  assert.match(koHtml, /<a href="\/" aria-current="page"><span>홈<\/span><\/a>/);
  assert.equal((koHtml.match(/<details name="home-faq">/g) ?? []).length, 4);
  assert.match(koHtml, /"@type":"FAQPage"/);
  assert.match(koHtml, /href="\/en" lang="en" hreflang="en"/);

  // closeBundle은 루트 프리렌더 HTML을 템플릿으로 재사용하므로 후속 라우트의 data-seo-home 갱신·제거를 함께 검증한다.
  const enHomeHtml = renderPrerenderedHtml(koHtml, '/en', 'en');
  assert.match(enHomeHtml, /<html lang="en"[^>]*data-seo-home="\/en">/);
  assert.match(enHomeHtml, /class="seo-shell seo-shell--home"/);
  assert.match(enHomeHtml, /<h1><span>AI English Syntax Analyzer<\/span>/);
  assert.equal((enHomeHtml.match(/<details name="home-faq">/g) ?? []).length, 4);

  const zhHomeHtml = renderPrerenderedHtml(koHtml, '/zh-Hans', 'zh-Hans');
  assert.match(zhHomeHtml, /<html lang="zh-Hans"[^>]*data-seo-home="\/zh-Hans">/);
  assert.match(zhHomeHtml, /id="noto-sans-sc"/);
  assert.equal((zhHomeHtml.match(/<details name="home-faq">/g) ?? []).length, 4);

  const enHtml = renderPrerenderedHtml(koHtml, '/en/analyzer', 'en');
  assert.match(enHtml, /<html lang="en"/);
  assert.doesNotMatch(enHtml, /data-seo-home=/);
  assert.match(enHtml, /class="seo-shell seo-shell--page"/);
  assert.match(
    enHtml,
    /<link rel="canonical" href="https:\/\/syntax-analyzer\.romantech\.net\/en\/analyzer"/,
  );
  assert.match(enHtml, /<h1>Analyze an English sentence<\/h1>/);
  assert.match(enHtml, /"@type":"BreadcrumbList"/);

  const editorHtml = renderPrerenderedHtml(koHtml, '/editor', 'ko');
  assert.doesNotMatch(editorHtml, /data-seo-home=/);
  assert.match(editorHtml, /class="seo-shell seo-shell--page"/);
  assert.match(editorHtml, /<h1>영어 구문 편집기<\/h1>/);

  const jaHtml = renderPrerenderedHtml(koHtml, '/ja', 'ja');
  assert.match(jaHtml, /<html lang="ja"[^>]*data-seo-home="\/ja">/);
  assert.match(jaHtml, /id="pretendard-jp"/);
  assert.equal((jaHtml.match(/<details name="home-faq">/g) ?? []).length, 4);

  const notFoundHtml = renderPrerenderedHtml(koHtml, '/404', 'ko');
  assert.doesNotMatch(notFoundHtml, /data-seo-home=/);
  assert.match(notFoundHtml, /class="seo-shell seo-shell--page"/);
  assert.match(notFoundHtml, /<meta name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(notFoundHtml, /<link rel="canonical"/);
});

test('정적 sitemap.xml이 다국어 사이트맵 생성 결과와 일치한다', async () => {
  const publicSitemap = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
  assert.equal(publicSitemap, buildSitemapXml());
});
