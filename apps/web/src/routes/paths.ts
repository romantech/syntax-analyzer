import type { AnalysisSource } from '@/features/syntax-editor';
import { type Language, localizePath } from '../i18n/languages.ts';

export const SITE_URLS = {
  ROOT: '/',
  ANALYZER: {
    ROOT: '/analyzer',
    GENERATOR: '/analyzer?generate=1',
  },
  EDITOR: {
    ROOT: '/editor',
    EDIT: '/editor/:source/:entry',
  },
} as const;

export const getSyntaxEditorPath = (
  source: AnalysisSource,
  id: string,
  language?: Language | null,
) =>
  localizePath(
    SITE_URLS.EDITOR.EDIT.replace(/:source|:entry/g, (m) => {
      return m === ':source' ? source : encodeURIComponent(id);
    }),
    language,
  );

// Keep the original order for bookmarks created before sample URLs used IDs.
export const LEGACY_SAMPLE_IDS = [
  'mLy10VtmbT_JLzCK-G5-I',
  '06Y2m64EK_Ti554mgq8An',
  'N2PyhdWfx9JcJJxG-Yvqs',
  'iQhJqQHMDx_ASZEsxZu8L',
  'nCczMprOAbZ4O9HAFGDPL',
] as const;
