import { atom, createStore, type Getter, type Setter } from 'jotai';
import { createJSONStorage } from 'jotai/utils';

import { debounce, type Nullable } from '@/base';
import { INVALID_POPUP_DELAY } from '@/features/syntax-editor/constants/settings';
import type { TAnalysis, TSegment } from '@/features/syntax-editor/types/analysis';

export const analysisStore = createStore();

const userAnalysisListKey = 'userAnalysisList';
const userAnalysisStorage = createJSONStorage<TAnalysis[]>(() => window.localStorage);
const emptyUserAnalyses: TAnalysis[] = [];
const userAnalysesAtom = atom(emptyUserAnalyses);

export function readStoredUserAnalyses() {
  return userAnalysisStorage.getItem(userAnalysisListKey, emptyUserAnalyses);
}

userAnalysesAtom.onMount = (setAnalyses) => {
  const refresh = (event?: StorageEvent) => {
    try {
      if (
        event &&
        (event.key !== userAnalysisListKey || event.storageArea !== window.localStorage)
      ) {
        return;
      }
      setAnalyses(readStoredUserAnalyses());
    } catch {
      // Keep the last loaded list if the browser blocks storage access.
    }
  };
  refresh();
  window.addEventListener('storage', refresh);
  return () => window.removeEventListener('storage', refresh);
};

export const userAnalysisListAtom = atom((get) => get(userAnalysesAtom));

export function isSameUserAnalysis(saved: TAnalysis | undefined, opened: TAnalysis) {
  return saved?.id === opened.id && JSON.stringify(saved) === JSON.stringify(opened);
}

export function isCurrentStoredUserAnalysis(opened: TAnalysis) {
  try {
    const latest = readStoredUserAnalyses();
    return isSameUserAnalysis(
      latest.find(({ id }) => id === opened.id),
      opened,
    );
  } catch {
    // Storage may become unavailable after a request starts. Keep the result as a draft.
    return undefined;
  }
}

const updateUserAnalysesAtom = atom(
  null,
  (_, set, update: (latest: TAnalysis[]) => TAnalysis[] | 'missing' | 'conflict') => {
    let updatedAnalyses: TAnalysis[];
    try {
      // A storage event from another tab may still be pending.
      const latest = readStoredUserAnalyses();
      const next = update(latest);
      if (typeof next === 'string') return next;
      userAnalysisStorage.setItem(userAnalysisListKey, next);
      updatedAnalyses = next;
    } catch {
      return 'storage-error' as const;
    }

    set(userAnalysesAtom, updatedAnalyses);
    return updatedAnalyses;
  },
);

type SampleSegmentEdit = Pick<TAnalysis, 'sentence' | 'rootSegment'>;

export const sampleSegmentEditsAtom = atom<ReadonlyMap<string, SampleSegmentEdit>>(new Map());

export const selectedAnalysisAtom = atom<Nullable<TAnalysis>>(null);

export const addUserAnalysisActionAtom = atom(null, (_, set, analysis: TAnalysis) =>
  Array.isArray(set(updateUserAnalysesAtom, (latest) => [analysis, ...latest])),
);

export const removeUserAnalysisActionAtom = atom(null, (_, set, sentenceId: string) =>
  Array.isArray(
    set(updateUserAnalysesAtom, (latest) => latest.filter(({ id }) => id !== sentenceId)),
  ),
);

export const clearUserAnalysesActionAtom = atom(null, (_, set) =>
  Array.isArray(set(updateUserAnalysesAtom, () => [])),
);

export const saveSelectedAnalysisSegmentAtom = atom(
  null,
  (get, set, rootSegment: TSegment, isAnalyzedByGPT: boolean) => {
    const selectedAnalysis = get(selectedAnalysisAtom);
    if (!selectedAnalysis) return 'missing' as const;

    if (selectedAnalysis.source === 'sample') {
      const { id, sentence } = selectedAnalysis;
      set(sampleSegmentEditsAtom, (previous) =>
        new Map(previous).set(id, { sentence, rootSegment }),
      );
      set(selectedAnalysisAtom, { ...selectedAnalysis, rootSegment });
      return 'saved' as const;
    }

    const result = set(updateUserAnalysesAtom, (latest) => {
      const index = latest.findIndex(({ id }) => id === selectedAnalysis.id);
      if (index === -1) return 'missing';
      if (!isSameUserAnalysis(latest[index], selectedAnalysis)) return 'conflict';
      const updated = [...latest];
      updated[index] = { ...latest[index], rootSegment, isAnalyzedByGPT };
      return updated;
    });
    if (typeof result === 'string') return result;

    const updatedAnalysis = result.find(({ id }) => id === selectedAnalysis.id);
    if (!updatedAnalysis) return 'missing' as const;
    set(selectedAnalysisAtom, updatedAnalysis);
    return 'saved' as const;
  },
);

type TaggingFeedback = {
  begin: number;
  end: number;
  reason: 'crossing' | 'duplicate';
  interaction: 'drag' | 'tap';
};

export const taggingFeedbackAtom = atom<TaggingFeedback | null>(null);

const debouncedClearTaggingFeedback = debounce(
  (get: Getter, set: Setter, feedback: TaggingFeedback) => {
    if (get(taggingFeedbackAtom) === feedback) set(taggingFeedbackAtom, null);
  },
  INVALID_POPUP_DELAY,
);

export const showTaggingFeedbackAtom = atom(null, (get, set, feedback: TaggingFeedback) => {
  set(taggingFeedbackAtom, feedback);
  if (feedback.interaction === 'drag') debouncedClearTaggingFeedback(get, set, feedback);
});
