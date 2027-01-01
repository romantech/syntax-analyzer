export const LANGUAGES = {
  ko: '한국어',
  en: 'English',
  'zh-Hans': '简体中文',
  ja: '日本語',
} as const;

export type Language = keyof typeof LANGUAGES;

export const DEFAULT_LANGUAGE: Language = 'ko';
export const PREFIXED_LANGUAGES = ['en', 'zh-Hans', 'ja'] as const satisfies readonly Language[];
export const ALL_LANGUAGES = [
  DEFAULT_LANGUAGE,
  ...PREFIXED_LANGUAGES,
] as const satisfies readonly Language[];
export const LANGUAGE_STORAGE_KEY = 'syntax-analyzer-language';
export const LANGUAGE_SUGGESTION_DISMISSED_KEY = 'syntax-analyzer-language-suggestion-dismissed';

export function isLanguage(value: string | null | undefined): value is Language {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value);
}

export function isPrefixedLanguage(
  value: string | null | undefined,
): value is (typeof PREFIXED_LANGUAGES)[number] {
  return typeof value === 'string' && (PREFIXED_LANGUAGES as readonly string[]).includes(value);
}

export function matchBrowserLanguage(browserLanguages: readonly string[]): Language | null {
  for (const tag of browserLanguages) {
    const [language, scriptOrRegion] = tag.toLowerCase().split('-');
    switch (language) {
      case 'ko':
      case 'en':
      case 'ja':
        return language;
      case 'zh':
        if (
          !scriptOrRegion ||
          scriptOrRegion === 'hans' ||
          scriptOrRegion === 'cn' ||
          scriptOrRegion === 'sg'
        ) {
          return 'zh-Hans';
        }
        break;
    }
  }
  return null;
}

export function getSuggestedLanguage(
  activeLanguage: Language,
  storedLanguage: string | null,
  dismissed: boolean,
  browserLanguages: readonly string[],
): Language | null {
  if (dismissed || isLanguage(storedLanguage)) return null;
  const preferred = matchBrowserLanguage(browserLanguages);
  return preferred && preferred !== activeLanguage ? preferred : null;
}

export function getLanguageFromPathname(pathname: string): Language | null {
  const segment = pathname.split('/')[1];
  if (!segment) return null;
  for (const language of PREFIXED_LANGUAGES) {
    if (segment === language || segment.toLowerCase() === language.toLowerCase()) {
      return language;
    }
  }
  return null;
}

export function stripLanguagePrefix(pathname: string): string {
  const segment = pathname.split('/')[1];
  if (!segment) return '/';
  const lower = segment.toLowerCase();
  const matched =
    lower === DEFAULT_LANGUAGE ||
    PREFIXED_LANGUAGES.some((language) => lower === language.toLowerCase());
  if (!matched) return pathname || '/';
  const rest = pathname.slice(segment.length + 1);
  return rest.startsWith('/') ? rest : rest ? `/${rest}` : '/';
}

export function localizePath(path: string, language?: Language | null): string {
  const match = path.match(/^([^?#]*)(.*)$/);
  const rawPathname = match?.[1] || '/';
  const suffix = match?.[2] ?? '';
  const basePath = stripLanguagePrefix(rawPathname);
  const normalizedBase =
    basePath.length > 1 && basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;

  if (!language || language === DEFAULT_LANGUAGE) {
    return `${normalizedBase}${suffix}`;
  }
  return normalizedBase === '/'
    ? `/${language}${suffix}`
    : `/${language}${normalizedBase}${suffix}`;
}

export function getInitialLanguage(pathname: string, storedLanguage: string | null): Language {
  const pathLanguage = getLanguageFromPathname(pathname);
  if (pathLanguage) return pathLanguage;
  if (isLanguage(storedLanguage)) return storedLanguage;
  return DEFAULT_LANGUAGE;
}
