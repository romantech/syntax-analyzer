import type { AnalysisSource } from '@/features/syntax-editor/types/analysis';

type DraftClearListener = (expectedDraft?: string) => void;
type ListTabListener = (tab: AnalysisSource) => void;

const draftClearListeners = new Set<DraftClearListener>();
const listTabListeners = new Set<ListTabListener>();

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

function parseListTab(value: string): AnalysisSource | null {
  return value === 'user' || value === 'sample' ? value : null;
}

export function readAnalyzerListTab(): AnalysisSource | null {
  return parseListTab(listTab.read());
}

export function writeAnalyzerListTab(tab: string): AnalysisSource {
  const next = parseListTab(tab) ?? 'user';
  listTab.write(next);
  return next;
}

export function notifyAnalyzerListTab(tab: AnalysisSource) {
  for (const listener of listTabListeners) listener(tab);
}

export function subscribeAnalyzerListTab(listener: ListTabListener) {
  listTabListeners.add(listener);
  return () => {
    listTabListeners.delete(listener);
  };
}
