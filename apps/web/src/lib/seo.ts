import {
  ALL_LANGUAGES,
  DEFAULT_LANGUAGE,
  type Language,
  localizePath,
  stripLanguagePrefix,
} from '../i18n/languages.ts';
import en from '../i18n/locales/en/translation.json' with { type: 'json' };
import ja from '../i18n/locales/ja/translation.json' with { type: 'json' };
import ko from '../i18n/locales/ko/translation.json' with { type: 'json' };
import zhHans from '../i18n/locales/zh-Hans/translation.json' with { type: 'json' };

export const SITE_ORIGIN = 'https://syntax-analyzer.romantech.net';
export const OG_IMAGE_URL = 'https://bit.ly/3QPPIn1';

export const SEO_PAGE_KEYS = ['home', 'analyzer', 'editor'] as const;
export type SeoPageKey = (typeof SEO_PAGE_KEYS)[number];

export const PAGE_BASE_PATHS: Record<SeoPageKey, string> = {
  home: '/',
  analyzer: '/analyzer',
  editor: '/editor',
};

export const OG_LOCALES: Record<Language, string> = {
  ko: 'ko_KR',
  en: 'en_US',
  ja: 'ja_JP',
  'zh-Hans': 'zh_CN',
};

interface SeoTranslationBundle {
  analyzer: Pick<typeof ko.analyzer, 'title'>;
  common: Pick<typeof ko.common, 'goHome' | 'notFoundHeading'>;
  generator: Pick<typeof ko.generator, 'heading'>;
  home: typeof ko.home;
  nav: Pick<typeof ko.nav, 'analyzer' | 'editor' | 'home' | 'languages' | 'main'>;
}

export const TRANSLATIONS: Record<Language, SeoTranslationBundle> = {
  ko,
  en,
  ja,
  'zh-Hans': zhHans,
};

interface PageMetaCopy {
  title: string;
  description: string;
  breadcrumbName: string;
}

interface LocaleSeoCopy {
  pages: Record<SeoPageKey, PageMetaCopy>;
  notFoundTitle: string;
  notFoundDescription: string;
  appAlternateName: string;
  featureList: string[];
  priceCurrency: string;
}

export const SEO_COPY: Record<Language, LocaleSeoCopy> = {
  ko: {
    pages: {
      home: {
        title: '영어 구문 분석기 - AI 영어 문장 구조 분석·편집 | Syntax Analyzer',
        description:
          'AI 영어 구문 분석기로 영어 문장의 주어·동사·목적어와 구·절 구조를 한눈에 분석하세요. 30가지 이상 문법 태그 편집, AI 번역·해설, 발음 듣기, 이미지 저장을 무료로 지원합니다.',
        breadcrumbName: '홈',
      },
      analyzer: {
        title: '영어 문장 분석·랜덤 예문 생성 | 영어 구문 분석기',
        description:
          '영어 문장을 입력하면 AI가 주어, 동사, 목적어, 보어와 구·절 구조를 자동 분석합니다. 원하는 주제로 영어 연습 예문도 바로 생성해 보세요.',
        breadcrumbName: '영어 문장 분석',
      },
      editor: {
        title: '영어 구문 편집기 - 문법 태그 시각화·해설 | 영어 구문 분석기',
        description:
          '30가지 이상 문법 태그로 영어 문장의 단어·구·절 구조를 직접 태깅하고 편집하세요. 샘플 문장 번역·해설, 발음 듣기, PNG 이미지 저장을 지원합니다.',
        breadcrumbName: '영어 구문 편집기',
      },
    },
    notFoundTitle: '페이지를 찾을 수 없습니다 | 영어 구문 분석기',
    notFoundDescription: '요청한 페이지를 찾을 수 없습니다. 영어 구문 분석기 홈으로 이동해 주세요.',
    appAlternateName: 'Syntax Analyzer',
    featureList: [
      'AI 영어 구문 분석 (주어·동사·목적어·보어·구·절 구조 시각화)',
      '30가지 이상 문법 태그 수동 구문 편집기',
      'AI 문장 번역, 주요 단어 발음 기호(IPA), 표현 및 문법 해설',
      '기기 내장 영어 발음 듣기',
      '분석 결과 PNG 이미지 저장 및 주제별 랜덤 영어 예문 생성',
    ],
    priceCurrency: 'KRW',
  },
  en: {
    pages: {
      home: {
        title: 'Syntax Analyzer - AI English Sentence Structure Analyzer & Editor',
        description:
          'Analyze English sentence structure with AI. Visualize subjects, verbs, objects, phrases, and clauses, edit with 30+ grammar tags, listen to pronunciation, and export PNGs.',
        breadcrumbName: 'Home',
      },
      analyzer: {
        title: 'Analyze an English Sentence & Generate Examples | Syntax Analyzer',
        description:
          'Paste an English sentence to analyze its grammatical structure with AI, or generate custom English practice sentences by topic.',
        breadcrumbName: 'Analyze an English sentence',
      },
      editor: {
        title: 'English Syntax Editor - Grammar Tagging & Notes | Syntax Analyzer',
        description:
          'Explore and edit English sentence structures with over 30 grammar tags, AI notes, pronunciation playback, and PNG image export.',
        breadcrumbName: 'Syntax Editor',
      },
    },
    notFoundTitle: 'Page not found | Syntax Analyzer',
    notFoundDescription: 'The page you requested could not be found.',
    appAlternateName: '영어 구문 분석기',
    featureList: [
      'AI English syntax analysis for subjects, verbs, objects, phrases, and clauses',
      'Interactive syntax editor with over 30 grammar tags',
      'AI plain-English notes, key vocabulary with IPA, and grammar explanations',
      'On-device English pronunciation playback',
      'PNG image export and topic-based random English sentence generator',
    ],
    priceCurrency: 'USD',
  },
  ja: {
    pages: {
      home: {
        title: '英語構文アナライザー - AI英文構造解析・編集ツール | Syntax Analyzer',
        description:
          'AIで英文の主語・動詞・目的語や句・節の構造をひと目で解析。30種類以上の文法タグ編集、翻訳・解説、発音再生、PNG保存に対応した無料英語構文解析ツールです。',
        breadcrumbName: 'ホーム',
      },
      analyzer: {
        title: '英文の構文解析・ランダム例文生成 | 英語構文アナライザー',
        description:
          '英文を入力するとAIが主語・動詞・目的語や句・節の構造を自動解析します。好きなトピックで練習用の英文も生成できます。',
        breadcrumbName: '英文の構文解析',
      },
      editor: {
        title: '英語構文エディター - 文法タグ編集・解説 | 英語構文アナライザー',
        description:
          '30種類以上の文法タグで英文の単語・句・節を直接タグ付け・編集できます。例文の翻訳・解説、発音再生、画像保存にも対応しています。',
        breadcrumbName: '英語構文エディター',
      },
    },
    notFoundTitle: 'ページが見つかりません | 英語構文アナライザー',
    notFoundDescription: 'お探しのページは見つかりませんでした。',
    appAlternateName: 'Syntax Analyzer',
    featureList: [
      'AIによる英文の主語・動詞・目的語・句・節の構文解析',
      '30種類以上の文法タグによる構文エディター',
      'AI翻訳・単語の発音記号（IPA）・表現・文法解説',
      '端末音声による英語発音再生',
      'PNG画像保存およびテーマ別ランダム英文生成',
    ],
    priceCurrency: 'JPY',
  },
  'zh-Hans': {
    pages: {
      home: {
        title: '英语句法分析器 - AI 英语句子结构分析与编辑工具 | Syntax Analyzer',
        description:
          '使用 AI 一目了然地分析英语句子的主语、谓语、宾语及短语和从句结构。支持 30 多种语法标签编辑、翻译讲解、发音朗读与 PNG 图片导出。',
        breadcrumbName: '首页',
      },
      analyzer: {
        title: '英语句子分析与随机例句生成 | 英语句法分析器',
        description:
          '输入英语句子即可由 AI 自动分析句子成分与短语、从句结构，也可按自选主题生成英语练习例句。',
        breadcrumbName: '英语句子分析',
      },
      editor: {
        title: '英语句法编辑器 - 语法标签标注与讲解 | 英语句法分析器',
        description:
          '使用 30 多种语法标签标注和编辑英文单词、短语与从句结构，支持示例句子翻译讲解、发音播放与图片保存。',
        breadcrumbName: '英语句法编辑器',
      },
    },
    notFoundTitle: '未找到页面 | 英语句法分析器',
    notFoundDescription: '未找到你请求的页面。',
    appAlternateName: 'Syntax Analyzer',
    featureList: [
      'AI 英语句法分析（可视化主语、动词、宾语、短语与从句结构）',
      '支持 30 多种语法标签的交互式句法编辑器',
      'AI 句子翻译、核心词汇音标（IPA）、表达与语法讲解',
      '本地英文发音朗读',
      'PNG 图片导出与自选主题随机英文例句生成',
    ],
    priceCurrency: 'CNY',
  },
};

export interface FaqItem {
  question: string;
  answer: string;
}

export function getHomeFaqItems(language: Language): FaqItem[] {
  const { home } = TRANSLATIONS[language];
  return [
    { question: home.faqQ1, answer: home.faqA1 },
    { question: home.faqQ2, answer: home.faqA2 },
    { question: home.faqQ3, answer: home.faqA3 },
    { question: home.faqQ4, answer: home.faqA4 },
  ];
}

export interface ResolvedSeoRoute {
  page: SeoPageKey | 'notFound';
  canonicalBasePath: string;
  robots: string;
}

export function resolveSeoRoute(pathname: string): ResolvedSeoRoute {
  const stripped = stripLanguagePrefix(pathname);
  const normalized =
    stripped.length > 1 && stripped.endsWith('/') ? stripped.slice(0, -1) : stripped;

  if (normalized === '/') {
    return { page: 'home', canonicalBasePath: '/', robots: 'index, follow' };
  }
  if (normalized === '/analyzer') {
    return { page: 'analyzer', canonicalBasePath: '/analyzer', robots: 'index, follow' };
  }
  if (normalized === '/editor') {
    return { page: 'editor', canonicalBasePath: '/editor', robots: 'index, follow' };
  }
  if (/^\/editor\/sample\/[^/]+$/.test(normalized)) {
    return { page: 'editor', canonicalBasePath: '/editor', robots: 'index, follow' };
  }
  if (/^\/editor\/user\/[^/]+$/.test(normalized)) {
    return { page: 'editor', canonicalBasePath: '/editor', robots: 'noindex, follow' };
  }

  return { page: 'notFound', canonicalBasePath: normalized, robots: 'noindex, nofollow' };
}

export interface AlternateLink {
  hrefLang: Language | 'x-default';
  href: string;
}

export interface PageSeoMetadata {
  lang: Language;
  page: SeoPageKey | 'notFound';
  title: string;
  description: string;
  siteName: string;
  robots: string;
  canonicalUrl: string | null;
  alternates: AlternateLink[];
  ogLocale: string;
  ogAlternateLocales: string[];
  structuredData: Record<string, unknown> | null;
}

function buildAbsoluteUrl(basePath: string, language: Language): string {
  return `${SITE_ORIGIN}${localizePath(basePath, language)}`;
}

export function getAlternateLinks(basePath: string): AlternateLink[] {
  return [
    ...ALL_LANGUAGES.map((language) => ({
      hrefLang: language,
      href: buildAbsoluteUrl(basePath, language),
    })),
    {
      hrefLang: 'x-default',
      href: buildAbsoluteUrl(basePath, 'en'),
    },
  ];
}

function buildStructuredData(page: SeoPageKey, language: Language): Record<string, unknown> {
  const copy = SEO_COPY[language];
  const translation = TRANSLATIONS[language];
  const homeUrl = buildAbsoluteUrl('/', language);
  const pageUrl = buildAbsoluteUrl(PAGE_BASE_PATHS[page], language);
  const pageCopy = copy.pages[page];

  if (page === 'home') {
    const faqItems = getHomeFaqItems(language);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: translation.home.appTitle,
          alternateName: copy.appAlternateName,
          url: homeUrl,
          inLanguage: language,
        },
        {
          '@type': 'WebApplication',
          name: translation.home.appTitle,
          alternateName: copy.appAlternateName,
          url: homeUrl,
          applicationCategory: 'EducationalApplication',
          operatingSystem: 'Web',
          inLanguage: ALL_LANGUAGES,
          description: pageCopy.description,
          featureList: copy.featureList,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: copy.priceCurrency,
          },
          author: {
            '@type': 'Person',
            name: 'Romantech',
            url: 'https://romantech.net',
          },
        },
        {
          '@type': 'FAQPage',
          inLanguage: language,
          mainEntity: faqItems.map(({ question, answer }) => ({
            '@type': 'Question',
            name: question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: answer,
            },
          })),
        },
      ],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: pageCopy.title,
        description: pageCopy.description,
        url: pageUrl,
        inLanguage: language,
        isPartOf: {
          '@type': 'WebSite',
          name: translation.home.appTitle,
          url: homeUrl,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: copy.pages.home.breadcrumbName,
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: pageCopy.breadcrumbName,
            item: pageUrl,
          },
        ],
      },
    ],
  };
}

export function getPageSeoMetadata(pathname: string, language: Language): PageSeoMetadata {
  const route = resolveSeoRoute(pathname);
  const copy = SEO_COPY[language];
  const siteName = TRANSLATIONS[language].home.appTitle;
  const ogLocale = OG_LOCALES[language];
  const ogAlternateLocales = ALL_LANGUAGES.filter((item) => item !== language).map(
    (item) => OG_LOCALES[item],
  );

  if (route.page === 'notFound') {
    return {
      lang: language,
      page: 'notFound',
      title: copy.notFoundTitle,
      description: copy.notFoundDescription,
      siteName,
      robots: route.robots,
      canonicalUrl: null,
      alternates: [],
      ogLocale,
      ogAlternateLocales,
      structuredData: null,
    };
  }

  const pageCopy = copy.pages[route.page];
  return {
    lang: language,
    page: route.page,
    title: pageCopy.title,
    description: pageCopy.description,
    siteName,
    robots: route.robots,
    canonicalUrl: buildAbsoluteUrl(route.canonicalBasePath, language),
    alternates: getAlternateLinks(route.canonicalBasePath),
    ogLocale,
    ogAlternateLocales,
    structuredData: buildStructuredData(route.page, language),
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    document.head.append(element);
  }
  element.content = content;
}

export function syncDocumentSeo(pathname: string, language: Language = DEFAULT_LANGUAGE) {
  if (typeof document === 'undefined') return;
  const seo = getPageSeoMetadata(pathname, language);

  document.documentElement.lang = seo.lang;
  document.title = seo.title;

  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:site_name', seo.siteName);
  upsertMeta('property', 'og:description', seo.description);
  upsertMeta('property', 'og:locale', seo.ogLocale);
  upsertMeta('property', 'og:image', OG_IMAGE_URL);
  if (seo.canonicalUrl) {
    upsertMeta('property', 'og:url', seo.canonicalUrl);
  }
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description);
  upsertMeta('name', 'twitter:image', OG_IMAGE_URL);

  for (const el of document.head.querySelectorAll('meta[property="og:locale:alternate"]')) {
    el.remove();
  }
  for (const locale of seo.ogAlternateLocales) {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'og:locale:alternate');
    meta.content = locale;
    document.head.append(meta);
  }

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (seo.canonicalUrl) {
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    canonical.href = seo.canonicalUrl;
  } else {
    canonical?.remove();
  }

  for (const el of document.head.querySelectorAll('link[rel="alternate"][hreflang]')) {
    el.remove();
  }
  for (const { hrefLang, href } of seo.alternates) {
    const link = document.createElement('link');
    link.rel = 'alternate';
    link.hreflang = hrefLang;
    link.href = href;
    document.head.append(link);
  }

  let jsonLd = document.head.querySelector<HTMLScriptElement>('script#seo-structured-data');
  if (seo.structuredData) {
    if (!jsonLd) {
      jsonLd = document.createElement('script');
      jsonLd.id = 'seo-structured-data';
      jsonLd.type = 'application/ld+json';
      document.head.append(jsonLd);
    }
    jsonLd.textContent = JSON.stringify(seo.structuredData);
  } else {
    jsonLd?.remove();
  }
}

export function buildSitemapXml(): string {
  const urls = SEO_PAGE_KEYS.flatMap((pageKey) => {
    const basePath = PAGE_BASE_PATHS[pageKey];
    const alternates = getAlternateLinks(basePath);
    return ALL_LANGUAGES.map((language) => {
      const loc = buildAbsoluteUrl(basePath, language);
      const alternateLines = alternates
        .map(
          ({ hrefLang, href }) =>
            `    <xhtml:link rel="alternate" hreflang="${hrefLang}" href="${href}" />`,
        )
        .join('\n');
      return `  <url>\n    <loc>${loc}</loc>\n${alternateLines}\n  </url>`;
    });
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
