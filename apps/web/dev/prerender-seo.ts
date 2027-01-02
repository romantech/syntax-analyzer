import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';

import {
  ALL_LANGUAGES,
  DEFAULT_LANGUAGE,
  LANGUAGES,
  type Language,
  localizePath,
} from '../src/i18n/languages.ts';
import {
  buildSitemapXml,
  getHomeFaqItems,
  getPageSeoMetadata,
  OG_IMAGE_URL,
  PAGE_BASE_PATHS,
  SEO_COPY,
  SEO_PAGE_KEYS,
  type SeoPageKey,
  TRANSLATIONS,
} from '../src/lib/seo.ts';

const HEAD_START = '<!-- seo:head:start -->';
const HEAD_END = '<!-- seo:head:end -->';
const BODY_START = '<!-- seo:body:start -->';
const BODY_END = '<!-- seo:body:end -->';

const LOCALE_FONT_LINKS: Partial<Record<Language, { id: string; href: string }>> = {
  ja: {
    id: 'pretendard-jp',
    href: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-jp-dynamic-subset.min.css',
  },
  'zh-Hans': {
    id: 'noto-sans-sc',
    href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400..800&display=swap',
  },
};

const SEO_SHELL_STYLES = [
  '.seo-shell,.seo-shell *,.seo-shell *::before,.seo-shell *::after{box-sizing:border-box}',
  '.seo-shell{--seo-font:"Pretendard Variable",system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;min-height:100vh;color:var(--seo-fg,inherit);font-family:var(--seo-font)}',
  'html[lang="ja"] .seo-shell{--seo-font:"Pretendard JP Variable","Hiragino Sans","Yu Gothic","Noto Sans CJK JP",system-ui,sans-serif}',
  'html[lang="zh-Hans"] .seo-shell{--seo-font:"Noto Sans SC","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif}',
  'html.dark .seo-shell{--seo-bg:#111111;--seo-header-bg-lg:rgb(17 17 17 / 80%);--seo-fg:#fafafa;--seo-fg-muted:#a1a1aa;--seo-tab-bg:#27272a;--seo-border:#363739;--seo-accent:#5eead4;--seo-shadow:0 2px 4px rgb(9 9 11 / 64%),0 0 1px inset rgb(212 212 216 / 30%);--seo-gradient-hero:linear-gradient(to right,#5eead4,#facc15 90%);--seo-gradient:linear-gradient(to right,#5eead4,#facc15 70%)}',
  'html.light .seo-shell{--seo-bg:#ffffff;--seo-header-bg-lg:rgb(255 255 255 / 80%);--seo-fg:#09090b;--seo-fg-muted:#52525b;--seo-tab-bg:#e4e4e7;--seo-border:#e4e4e7;--seo-accent:#0d9488;--seo-shadow:0 2px 4px rgb(24 24 27 / 10%),0 0 1px rgb(24 24 27 / 30%);--seo-gradient-hero:linear-gradient(to right,#0d9488,#16a34a 45%,#949219 90%);--seo-gradient:linear-gradient(to right,#0d9488,#16a34a 35%,#949219 70%)}',
  '.seo-shell--home{display:flex;flex-direction:column;height:100vh}',
  '@supports (height:100dvh){.seo-shell--home{min-height:100dvh;height:100dvh}}',
  '.seo-header{position:sticky;top:0;width:100%;flex-shrink:0;z-index:10;padding:0.5rem;padding-top:calc(0.5rem + env(safe-area-inset-top,0px));background:var(--seo-bg);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:var(--seo-shadow)}',
  '.seo-header nav{max-width:90rem;margin:0 auto;display:flex;align-items:center;flex-wrap:wrap;gap:clamp(0px,calc(8vw - 26px),4px)}',
  '.seo-header a{display:flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;border-radius:0.75rem;font-weight:600;font-size:0.875rem;line-height:1.25rem;color:var(--seo-fg-muted);text-decoration:none}',
  '.seo-header a[aria-current="page"]{color:var(--seo-fg)}',
  '.seo-header a span{display:flex;align-items:center;justify-content:center;min-width:44px;min-height:40px;padding:4px clamp(4px,calc(8vw - 22px),12px);border-radius:0.75rem}',
  '.seo-header a[aria-current="page"] span{background:var(--seo-tab-bg)}',
  '.seo-shell--home .seo-main{width:100%;flex:1 1 0%;min-height:0;padding-inline:min(1rem,5vw);overflow-y:auto;scroll-snap-type:y proximity}',
  '@media (prefers-reduced-motion:reduce){.seo-shell--home .seo-main{scroll-snap-type:none}}',
  '.seo-sections{height:100%;max-width:90rem;margin:0 auto;display:flex;flex-direction:column}',
  '.seo-hero{position:relative;max-width:988px;width:100%;margin-inline:auto;min-height:100%;flex-shrink:0;display:flex;flex-direction:column;justify-content:center;gap:0.75rem;scroll-snap-align:start;padding-top:1.5rem;padding-bottom:calc(44px + 3rem + env(safe-area-inset-bottom,0px))}',
  '.seo-hero h1{margin:0;display:flex;flex-direction:column;gap:0.5rem}',
  '.seo-hero h1>span:first-child{width:fit-content;font-size:1.25rem;line-height:1.2;font-weight:700;background-image:var(--seo-gradient-hero);-webkit-background-clip:text;background-clip:text;color:transparent}',
  'html:lang(ko) .seo-hero{word-break:keep-all;overflow-wrap:anywhere}',
  '.seo-hero a{width:fit-content;max-width:100%;padding:0.75rem 1.5rem;min-height:3rem;margin-top:0.25rem;border-radius:6px;background:#0f766e;color:#fff;text-decoration:none;font-size:1.125rem;line-height:1.2;font-weight:600}',
  'html.dark .seo-hero a{background:var(--seo-accent);color:#042f2e}',
  '.seo-hero h1>span:last-child{font-family:"Pretendard Variable",system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;font-size:min(14vw,clamp(2.25rem,9.6vw,4.5rem));line-height:1.2;font-weight:800;text-transform:uppercase;white-space:pre-line}',
  '.seo-hero p{margin:0;max-width:32em;font-weight:500;font-size:1.0625rem;line-height:1.5;text-wrap:pretty}',
  '.seo-section{min-height:100%;flex-shrink:0;display:flex;flex-direction:column;justify-content:center;gap:1rem;padding-block:3rem;scroll-snap-align:start}',
  '.seo-section h2{margin:0;width:fit-content;font-size:1.75rem;line-height:1.33;font-weight:700;background-image:var(--seo-gradient);-webkit-background-clip:text;background-clip:text;color:transparent}',
  '.seo-section p,.seo-shell--page p{margin:0;max-width:48rem;line-height:1.65}',
  '.seo-section a,.seo-shell--page .seo-main a{color:var(--seo-accent);text-decoration:none;font-weight:500;width:fit-content}',
  '.seo-section details{max-width:48rem;border-bottom:1px solid var(--seo-border);padding-block:0.75rem}',
  '.seo-section summary{cursor:pointer;font-weight:600;line-height:1.5}',
  '.seo-section details p{margin-top:0.5rem;color:var(--seo-fg-muted)}',
  '.seo-shell--page .seo-main{max-width:90rem;margin:0 auto;padding:2rem 1rem;display:grid;gap:2rem}',
  '.seo-shell--page h1,.seo-shell--page h2{margin:0 0 0.75rem;line-height:1.3}',
  '.seo-lang-list{list-style:none;padding:0;margin:0.5rem 0 0;display:flex;flex-wrap:wrap;gap:1rem}',
  '.seo-lang-list a{color:var(--seo-fg-muted);text-decoration:none;font-size:0.875rem;font-weight:400}',
  '.seo-lang-list a[aria-current="page"]{color:var(--seo-fg);font-weight:600}',
  '@media (min-width:480px){.seo-header nav{gap:0.5rem}.seo-header a{font-size:0.9375rem}.seo-header a span{padding-inline:1rem}.seo-hero h1>span:last-child{line-height:1}}',
  '@media (min-width:768px){.seo-hero{gap:1rem}.seo-hero a{margin-top:0.5rem}}',
  '@media (min-width:62em){.seo-header{padding:1rem;padding-top:calc(1rem + env(safe-area-inset-top,0px));background:var(--seo-header-bg-lg)}.seo-header a{min-width:auto;min-height:2.5rem;font-size:1rem;line-height:1.5}.seo-header a span{min-width:auto;min-height:2.5rem;padding-block:0.5rem}.seo-hero h1>span:first-child{font-size:1.875rem}.seo-hero p{font-size:1.25rem;line-height:1.5}.seo-section h2{font-size:2.25rem;line-height:1.2}}',
].join('');

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderHeadTags(pathname: string, language: Language): string {
  const seo = getPageSeoMetadata(pathname, language);
  const font = LOCALE_FONT_LINKS[language];
  const lines = [
    `    <title>${escapeHtml(seo.title)}</title>`,
    `    <meta name="description" content="${escapeHtml(seo.description)}" />`,
    `    <meta name="robots" content="${escapeHtml(seo.robots)}" />`,
  ];

  if (seo.canonicalUrl) {
    lines.push(`    <link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`);
  }
  for (const { hrefLang, href } of seo.alternates) {
    lines.push(
      `    <link rel="alternate" hreflang="${escapeHtml(hrefLang)}" href="${escapeHtml(href)}" />`,
    );
  }

  lines.push(
    '    <meta property="og:type" content="website" />',
    `    <meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `    <meta property="og:site_name" content="${escapeHtml(seo.siteName)}" />`,
    `    <meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `    <meta property="og:locale" content="${escapeHtml(seo.ogLocale)}" />`,
    ...seo.ogAlternateLocales.map(
      (locale) => `    <meta property="og:locale:alternate" content="${escapeHtml(locale)}" />`,
    ),
    ...(seo.canonicalUrl
      ? [`    <meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`]
      : []),
    `    <meta property="og:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
    '    <meta name="twitter:card" content="summary_large_image" />',
    `    <meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `    <meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `    <meta name="twitter:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
  );

  if (font) {
    lines.push(
      `    <link id="${escapeHtml(font.id)}" crossorigin="anonymous" href="${escapeHtml(font.href)}" media="print" onload="this.media='all'" rel="stylesheet" />`,
      `    <noscript><link crossorigin="anonymous" href="${escapeHtml(font.href)}" rel="stylesheet" /></noscript>`,
    );
  }

  if (seo.structuredData) {
    const json = JSON.stringify(seo.structuredData).replaceAll('<', '\\u003c');
    lines.push(`    <script id="seo-structured-data" type="application/ld+json">${json}</script>`);
  }

  return lines.join('\n');
}

function renderLanguageLinks(basePath: string, activeLanguage: Language, label: string): string {
  const items = ALL_LANGUAGES.map((code) => {
    const href = localizePath(basePath, code);
    const current = code === activeLanguage ? ' aria-current="page"' : '';
    return `<li><a href="${escapeHtml(href)}" lang="${code}" hreflang="${code}"${current}>${escapeHtml(LANGUAGES[code])}</a></li>`;
  }).join('');
  return `<nav aria-label="${escapeHtml(label)}"><ul class="seo-lang-list">${items}</ul></nav>`;
}

function renderPrimaryNav(page: SeoPageKey | 'notFound', language: Language): string {
  const { nav } = TRANSLATIONS[language];
  const links: Array<{ key: SeoPageKey; href: string; label: string }> = [
    { key: 'home', href: localizePath('/', language), label: nav.home },
    { key: 'analyzer', href: localizePath('/analyzer', language), label: nav.analyzer },
    { key: 'editor', href: localizePath('/editor', language), label: nav.editor },
  ];
  return `<header class="seo-header"><nav aria-label="${escapeHtml(nav.main)}">${links
    .map(({ key, href, label }) => {
      const current = key === page ? ' aria-current="page"' : '';
      return `<a href="${escapeHtml(href)}"${current}><span>${escapeHtml(label)}</span></a>`;
    })
    .join('')}</nav></header>`;
}

function renderMainContent(page: SeoPageKey | 'notFound', language: Language): string {
  const t = TRANSLATIONS[language];
  const seo = SEO_COPY[language];

  if (page === 'home') {
    const faqItems = getHomeFaqItems(language)
      .map(
        ({ question, answer }) =>
          `<details name="home-faq"><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`,
      )
      .join('');
    return [
      '<main class="seo-main"><div class="seo-sections">',
      `<section class="seo-hero"><h1><span>${escapeHtml(t.home.heroLead)}</span> <span lang="en">Syntax\nAnalyzer</span></h1><p>${escapeHtml(t.home.heroDescription)}</p><a href="${escapeHtml(localizePath('/analyzer', language))}">${escapeHtml(t.home.analyzerLink)}</a></section>`,
      `<section class="seo-section"><h2>${escapeHtml(t.home.analyzerTitle.replaceAll('\n', ' '))}</h2><p>${escapeHtml(t.home.analyzerDescription)}</p><p>${escapeHtml(t.home.analyzerExample)}</p><a href="${escapeHtml(localizePath('/analyzer', language))}">${escapeHtml(t.home.analyzerLink)}</a></section>`,
      `<section class="seo-section"><h2>${escapeHtml(t.home.editorTitle.replaceAll('\n', ' '))}</h2><p>${escapeHtml(t.home.editorDescription)}</p><p>${escapeHtml(t.home.editorExample)}</p><a href="${escapeHtml(localizePath('/editor', language))}">${escapeHtml(t.home.editorLink)}</a></section>`,
      `<section class="seo-section"><h2>${escapeHtml(t.home.generatorTitle.replaceAll('\n', ' '))}</h2><p>${escapeHtml(t.home.generatorDescription)}</p><p>${escapeHtml(t.home.generatorExample)}</p><a href="${escapeHtml(localizePath('/analyzer?generate=1', language))}">${escapeHtml(t.home.generatorLink)}</a></section>`,
      `<section class="seo-section" aria-labelledby="faq-showcase-heading"><h2 id="faq-showcase-heading">${escapeHtml(t.home.faqHeading)}</h2>${faqItems}${renderLanguageLinks('/', language, t.nav.languages)}</section>`,
      '</div></main>',
    ].join('');
  }

  if (page === 'analyzer') {
    return [
      '<main class="seo-main">',
      `<section><h1>${escapeHtml(t.analyzer.title)}</h1><p>${escapeHtml(seo.pages.analyzer.description)}</p><p>${escapeHtml(t.home.analyzerDescription)}</p></section>`,
      `<section><h2>${escapeHtml(t.generator.heading)}</h2><p>${escapeHtml(t.home.generatorDescription)}</p></section>`,
      renderLanguageLinks('/analyzer', language, t.nav.languages),
      '</main>',
    ].join('');
  }

  if (page === 'editor') {
    return [
      '<main class="seo-main">',
      `<section><h1>${escapeHtml(seo.pages.editor.breadcrumbName)}</h1><p>${escapeHtml(seo.pages.editor.description)}</p><p>${escapeHtml(t.home.editorDescription)}</p></section>`,
      renderLanguageLinks('/editor', language, t.nav.languages),
      '</main>',
    ].join('');
  }

  return [
    '<main class="seo-main">',
    `<section><h1>${escapeHtml(t.common.notFoundHeading)}</h1><p>${escapeHtml(seo.notFoundDescription)}</p><a href="${escapeHtml(localizePath('/', language))}">${escapeHtml(t.common.goHome)}</a></section>`,
    '</main>',
  ].join('');
}

function renderPrerenderedBody(pathname: string, language: Language): string {
  const seo = getPageSeoMetadata(pathname, language);
  const shellVariant = seo.page === 'home' ? 'seo-shell--home' : 'seo-shell--page';
  return `<style>${SEO_SHELL_STYLES}</style><div class="seo-shell ${shellVariant}">${renderPrimaryNav(seo.page, language)}${renderMainContent(seo.page, language)}</div>`;
}

function replaceSection(html: string, start: string, end: string, replacement: string): string {
  const startIndex = html.indexOf(start);
  const endIndex = html.indexOf(end);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error(`Missing SEO prerender marker pair: ${start} ... ${end}`);
  }
  return `${html.slice(0, startIndex + start.length)}\n${replacement}\n${html.slice(endIndex)}`;
}

export function renderPrerenderedHtml(
  templateHtml: string,
  pathname: string,
  language: Language,
): string {
  const seo = getPageSeoMetadata(pathname, language);
  const homeAttr =
    seo.page === 'home' ? ` data-seo-home="${escapeHtml(localizePath('/', language))}"` : '';
  const withHtmlAttrs = templateHtml.replace(/<html\b[^>]*>/i, (tag) => {
    const withoutHome = tag.replace(/\s+data-seo-home="[^"]*"/gi, '');
    const withLang = /lang="[^"]*"/i.test(withoutHome)
      ? withoutHome.replace(/lang="[^"]*"/i, `lang="${seo.lang}"`)
      : withoutHome.replace(/<html/i, `<html lang="${seo.lang}"`);
    return homeAttr ? withLang.replace(/>$/, `${homeAttr}>`) : withLang;
  });
  const withHead = replaceSection(
    withHtmlAttrs,
    HEAD_START,
    HEAD_END,
    renderHeadTags(pathname, language),
  );
  return replaceSection(withHead, BODY_START, BODY_END, renderPrerenderedBody(pathname, language));
}

export function prerenderSeo(): Plugin {
  let outDir = '';

  return {
    name: 'prerender-seo',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return renderPrerenderedHtml(html, '/', DEFAULT_LANGUAGE);
      },
    },
    async closeBundle() {
      const rootHtmlPath = path.join(outDir, 'index.html');
      const template = await readFile(rootHtmlPath, 'utf8');

      for (const pageKey of SEO_PAGE_KEYS) {
        const basePath = PAGE_BASE_PATHS[pageKey];
        for (const language of ALL_LANGUAGES) {
          if (pageKey === 'home' && language === DEFAULT_LANGUAGE) continue;
          const routePath = localizePath(basePath, language);
          const outputPath = path.join(outDir, routePath.slice(1), 'index.html');
          await mkdir(path.dirname(outputPath), { recursive: true });
          await writeFile(outputPath, renderPrerenderedHtml(template, routePath, language), 'utf8');
        }
      }

      await writeFile(
        path.join(outDir, '404.html'),
        renderPrerenderedHtml(template, '/404', DEFAULT_LANGUAGE),
        'utf8',
      );
      await writeFile(path.join(outDir, 'sitemap.xml'), buildSitemapXml(), 'utf8');
    },
  };
}
