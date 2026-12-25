import type { AnalysisSource } from '@/features/syntax-editor/types/analysis';

const draftStorageKey = 'syntax-analyzer-draft';
const listTabStorageKey = 'syntax-analyzer-list-tab';

type DraftClearListener = (expectedDraft?: string) => void;

let fallbackDraft = '';
let fallbackListTab: AnalysisSource = 'user';
const draftClearListeners = new Set<DraftClearListener>();

function normalizeListTab(value: string | null | undefined): AnalysisSource {
  return value === 'sample' ? 'sample' : 'user';
}

export function readAnalyzerDraft() {
  try {
    return window.sessionStorage.getItem(draftStorageKey) ?? '';
  } catch {
    return fallbackDraft;
  }
}

export function writeAnalyzerDraft(draft: string) {
  fallbackDraft = draft;
  try {
    if (draft) window.sessionStorage.setItem(draftStorageKey, draft);
    else window.sessionStorage.removeItem(draftStorageKey);
  } catch {
    // Keep the in-memory fallback when session storage is unavailable.
  }
}

export function clearAnalyzerDraft(expectedDraft?: string) {
  if (expectedDraft === undefined || readAnalyzerDraft() === expectedDraft) {
    writeAnalyzerDraft('');
  }
  for (const listener of draftClearListeners) listener(expectedDraft);
}

export function subscribeAnalyzerDraftClear(listener: DraftClearListener) {
  draftClearListeners.add(listener);
  return () => {
    draftClearListeners.delete(listener);
  };
}

export function readAnalyzerListTab(): AnalysisSource {
  try {
    return normalizeListTab(window.sessionStorage.getItem(listTabStorageKey));
  } catch {
    return fallbackListTab;
  }
}

export function writeAnalyzerListTab(tab: string): AnalysisSource {
  const next = normalizeListTab(tab);
  fallbackListTab = next;
  try {
    window.sessionStorage.setItem(listTabStorageKey, next);
  } catch {
    // Keep the in-memory fallback when session storage is unavailable.
  }
  return next;
}
