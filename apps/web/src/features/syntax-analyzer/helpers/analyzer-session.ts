import type { AnalysisSource } from '@/features/syntax-editor/types/analysis';

type DraftClearListener = (expectedDraft?: string) => void;

const draftClearListeners = new Set<DraftClearListener>();

function createSessionValue(key: string) {
  let fallback = '';
  let writeFailed = false;

  function read() {
    // Storage may still return an older value after a quota error.
    if (writeFailed) return fallback;
    try {
      return window.sessionStorage.getItem(key) ?? '';
    } catch {
      return fallback;
    }
  }

  function write(value: string) {
    fallback = value;
    try {
      if (value) window.sessionStorage.setItem(key, value);
      else window.sessionStorage.removeItem(key);
      writeFailed = false;
    } catch {
      writeFailed = true;
    }
  }

  return { read, write };
}

export const { read: readAnalyzerDraft, write: writeAnalyzerDraft } =
  createSessionValue('syntax-analyzer-draft');
const listTab = createSessionValue('syntax-analyzer-list-tab');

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

function normalizeListTab(value: string): AnalysisSource {
  return value === 'sample' ? 'sample' : 'user';
}

export function readAnalyzerListTab(): AnalysisSource {
  return normalizeListTab(listTab.read());
}

export function writeAnalyzerListTab(tab: string): AnalysisSource {
  const next = normalizeListTab(tab);
  listTab.write(next);
  return next;
}
