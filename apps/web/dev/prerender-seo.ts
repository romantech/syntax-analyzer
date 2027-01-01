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

function renderPrimaryNav(language: Language): string {
  const { nav } = TRANSLATIONS[language];
  const links = [
    { href: localizePath('/', language), label: nav.home },
    { href: localizePath('/analyzer', language), label: nav.analyzer },
    { href: localizePath('/editor', language), label: nav.editor },
  ];
  return `<header class="seo-header"><nav aria-label="${escapeHtml(nav.main)}">${links
    .map(({ href, label }) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`)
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
      '<main class="seo-main">',
      `<section><h1><span>${escapeHtml(t.home.heroLead)}</span> <span lang="en">Syntax Analyzer</span></h1><p>${escapeHtml(t.home.heroDescription)}</p></section>`,
      `<section><h2>${escapeHtml(t.home.analyzerTitle.replaceAll('\n', ' '))}</h2><p>${escapeHtml(t.home.analyzerDescription)}</p><a href="${escapeHtml(localizePath('/analyzer', language))}">${escapeHtml(t.home.analyzerLink)}</a></section>`,
      `<section><h2>${escapeHtml(t.home.editorTitle.replaceAll('\n', ' '))}</h2><p>${escapeHtml(t.home.editorDescription)}</p><a href="${escapeHtml(localizePath('/editor', language))}">${escapeHtml(t.home.editorLink)}</a></section>`,
      `<section><h2>${escapeHtml(t.home.generatorTitle.replaceAll('\n', ' '))}</h2><p>${escapeHtml(t.home.generatorDescription)}</p><a href="${escapeHtml(localizePath('/analyzer?generate=1', language))}">${escapeHtml(t.home.generatorLink)}</a></section>`,
      `<section aria-labelledby="home-faq-heading"><h2 id="home-faq-heading">${escapeHtml(t.home.faqHeading)}</h2>${faqItems}${renderLanguageLinks('/', language, t.nav.languages)}</section>`,
      '</main>',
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
    `<section><h1>${escapeHtml(t.common.errorHeading)}</h1><p>${escapeHtml(seo.notFoundDescription)}</p><a href="${escapeHtml(localizePath('/', language))}">${escapeHtml(t.common.goBack)}</a></section>`,
    '</main>',
  ].join('');
}

function renderPrerenderedBody(pathname: string, language: Language): string {
  const seo = getPageSeoMetadata(pathname, language);
  const style =
    '<style>.seo-shell{min-height:100vh;color:inherit;font-family:"Pretendard Variable",system-ui,sans-serif}.seo-header{border-bottom:1px solid rgba(128,128,128,.2);padding:1rem}.seo-header nav,.seo-main{max-width:80rem;margin:0 auto}.seo-header nav{display:flex;gap:1.25rem}.seo-main{padding:2rem 1rem;display:grid;gap:2rem}.seo-shell a{color:inherit}.seo-lang-list{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:1rem}</style>';
  return `${style}<div class="seo-shell">${renderPrimaryNav(language)}${renderMainContent(seo.page, language)}</div>`;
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
  const withLang = templateHtml.replace(/<html\b[^>]*>/i, (tag) =>
    /lang="[^"]*"/i.test(tag)
      ? tag.replace(/lang="[^"]*"/i, `lang="${seo.lang}"`)
      : tag.replace(/<html/i, `<html lang="${seo.lang}"`),
  );
  const withHead = replaceSection(
    withLang,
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
