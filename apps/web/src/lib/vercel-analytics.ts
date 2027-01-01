import { getLanguageFromPathname, localizePath, stripLanguagePrefix } from '../i18n/languages.ts';

const ALLOWED_BASE_PATHS = ['/', '/analyzer', '/editor'];

export function redactPageUrl<T extends { url: string; route?: string }>(event: T) {
  const { origin, pathname } = new URL(event.url);
  const firstSegment = pathname.split('/')[1];
  if (firstSegment && firstSegment.toLowerCase() === 'ko') return null;

  const language = getLanguageFromPathname(pathname);
  if (language && firstSegment !== language) return null;

  const stripped = stripLanguagePrefix(pathname);
  const basePath = stripped.length > 1 && stripped.endsWith('/') ? stripped.slice(0, -1) : stripped;
  const normalizedBase = basePath.startsWith('/editor/') ? '/editor' : basePath;
  if (!ALLOWED_BASE_PATHS.includes(normalizedBase)) return null;

  const path = localizePath(normalizedBase, language);
  return { ...event, url: origin + path, ...('route' in event && { route: path }) };
}
