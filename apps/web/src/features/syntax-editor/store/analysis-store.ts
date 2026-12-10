import { atom, createStore, type Getter, type Setter } from 'jotai';
import { atomWithStorage, createJSONStorage } from 'jotai/utils';

import { debounce, type Nullable } from '@/base';
import { INVALID_POPUP_DELAY } from '@/features/syntax-editor/constants/settings';
import type { TAnalysis, TSegment } from '@/features/syntax-editor/types/analysis';

export const analysisStore = createStore();

const userAnalysisListKey = 'userAnalysisList';
const userAnalysisStorage = createJSONStorage<TAnalysis[]>();

export const userAnalysisListAtom = atomWithStorage(userAnalysisListKey, [], userAnalysisStorage);

type SampleSegmentEdit = Pick<TAnalysis, 'sentence' | 'rootSegment'>;

export const sampleSegmentEditsAtom = atom<ReadonlyMap<string, SampleSegmentEdit>>(new Map());

export const selectedAnalysisAtom = atom<Nullable<TAnalysis>>(null);

export const addUserAnalysisActionAtom = atom(null, (_get, set, analysis: TAnalysis) => {
  // The editor's storage atom may be unmounted while the analyzer is open.
  const latestAnalyses = userAnalysisStorage.getItem(userAnalysisListKey, []);
  set(userAnalysisListAtom, [analysis, ...latestAnalyses]);
});

export const removeUserAnalysisActionAtom = atom(null, (_, set, sentenceId: string) => {
  set(userAnalysisListAtom, (prev) => prev.filter((analysis) => analysis.id !== sentenceId));
});

export const clearUserAnalysesActionAtom = atom(null, (_, set) => {
  set(userAnalysisListAtom, []);
});

export const saveSelectedAnalysisSegmentAtom = atom(null, (get, set, rootSegment: TSegment) => {
  const selectedAnalysis = get(selectedAnalysisAtom);
  if (!selectedAnalysis) return false;

  if (selectedAnalysis.source === 'sample') {
    const { id, sentence } = selectedAnalysis;
    set(sampleSegmentEditsAtom, (previous) => new Map(previous).set(id, { sentence, rootSegment }));
    set(selectedAnalysisAtom, { ...selectedAnalysis, rootSegment });
    return true;
  }

  // Read storage directly in case the other tab's storage event has not arrived yet.
  const analyses = userAnalysisStorage.getItem(userAnalysisListKey, []);
  const index = analyses.findIndex(({ id }) => id === selectedAnalysis.id);
  if (index === -1) return false;

  const updatedAnalysis = { ...analyses[index], rootSegment };
  const updatedAnalyses = [...analyses];
  updatedAnalyses[index] = updatedAnalysis;
  set(userAnalysisListAtom, updatedAnalyses);
  set(selectedAnalysisAtom, updatedAnalysis);
  return true;
});

type TaggingFeedback = { begin: number; end: number; reason: 'crossing' | 'duplicate' };

export const taggingFeedbackAtom = atom<TaggingFeedback | null>(null);

const debouncedClearTaggingFeedback = debounce((_get: Getter, set: Setter) => {
  set(taggingFeedbackAtom, null);
}, INVALID_POPUP_DELAY);

export const showTaggingFeedbackAtom = atom(null, (get, set, feedback: TaggingFeedback) => {
  set(taggingFeedbackAtom, feedback);
  debouncedClearTaggingFeedback(get, set);
});
