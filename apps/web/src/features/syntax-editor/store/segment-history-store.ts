import { atom } from 'jotai';
import { atomWithDefault, atomWithReset, RESET } from 'jotai/utils';

import type { Nullable } from '@/base';
import {
  addConstituent,
  fillSegment,
  generateConstituent,
  getTagLabelsAtRange,
  removeEmptySegment,
  resetControlPanelAtom,
  saveSelectedAnalysisSegmentAtom,
  selectedAnalysisAtom,
  showTaggingFeedbackAtom,
  type TAnalysis,
  type TSegment,
  validateSelectionBounds,
} from '@/features/syntax-editor';

import { deleteModeAtom, selectedTagAtom, selectedTokenRangeAtom } from './control-panel-store';

/**
 * useResetAtom 혹은 RESET 심볼을 이용해 초기값으로 되돌릴 수 있음
 * @see https://jotai.org/docs/utilities/resettable#atomwithreset
 *  */
export const segmentHistoryIndexAtom = atomWithReset(0);
/**
 * atomWithDefault 사용시 read function 으로 초기값을 지정할 수 있음
 * write function 은 atom()과 동일하게 사용 가능
 * e.g. setState(...) 혹은 setState(prev => ...) 형태로 사용 가능
 * useResetAtom 혹은 RESET 심볼을 이용해 초기값으로 되돌릴 수 있음
 * @see https://jotai.org/docs/utilities/resettable#atomwithdefault
 * */

type SegmentEdit = Pick<TAnalysis, 'rootSegment' | 'isAnalyzedByGPT'>;

export const segmentHistoryAtom = atomWithDefault<SegmentEdit[]>((get) => {
  const selectedAnalysis = get(selectedAnalysisAtom);
  return selectedAnalysis ? [selectedAnalysis] : [];
});

export const resetSegmentHistoryAtom = atom(null, (_, set) => {
  set(segmentHistoryAtom, RESET);
  set(segmentHistoryIndexAtom, RESET);
});

const currentSegmentEditAtom = atom((get) => {
  const history = get(segmentHistoryAtom);
  const index = get(segmentHistoryIndexAtom);
  return history[index] ?? null;
});

export const currentSegmentFromHistoryAtom = atom<Nullable<TSegment>>(
  (get) => get(currentSegmentEditAtom)?.rootSegment ?? null,
);

export const isCurrentSegmentAiAnalyzedAtom = atom(
  (get) => get(currentSegmentEditAtom)?.isAnalyzedByGPT ?? false,
);

export const updateSegmentHistoryAndIndexAtom = atom(
  (get) => get(currentSegmentFromHistoryAtom),
  (
    get,
    set,
    updatedSegment: TSegment,
    isAnalyzedByGPT: boolean = get(isCurrentSegmentAiAnalyzedAtom),
  ) => {
    set(selectedTokenRangeAtom, RESET);
    const cleanedSegment = removeEmptySegment(updatedSegment);
    const filledSegment = fillSegment(cleanedSegment, updatedSegment.end);

    set(segmentHistoryAtom, (prev) => {
      const newHistory = [
        ...prev.slice(0, get(segmentHistoryIndexAtom) + 1),
        { rootSegment: filledSegment, isAnalyzedByGPT },
      ];
      set(segmentHistoryIndexAtom, newHistory.length - 1);
      return newHistory;
    });

    if (!get(hasAddedTagAtom)) set(deleteModeAtom, RESET);
  },
);

export const applySelectedTagAtom = atom(
  null,
  (get, set, begin: number, end: number, interaction: 'drag' | 'tap') => {
    const segment = get(currentSegmentFromHistoryAtom);
    const selectedTag = get(selectedTagAtom);
    if (!segment || !selectedTag) return;

    if (!validateSelectionBounds(segment, begin, end)) {
      set(showTaggingFeedbackAtom, { begin, end, reason: 'crossing', interaction });
      return;
    }

    if (getTagLabelsAtRange(segment, begin, end).includes(selectedTag.label)) {
      set(showTaggingFeedbackAtom, { begin, end, reason: 'duplicate', interaction });
      return;
    }

    const constituent = generateConstituent(selectedTag, begin, end);
    set(updateSegmentHistoryAndIndexAtom, addConstituent(segment, begin, end, constituent));
  },
);

export const undoRedoAbilityAtom = atom((get) => {
  const index = get(segmentHistoryIndexAtom);
  const history = get(segmentHistoryAtom);

  return {
    undo: index > 0,
    redo: index < history.length - 1,
  };
});

export const undoRedoActionAtom = atom(
  (get) => get(undoRedoAbilityAtom),
  (_get, set, type: 'undo' | 'redo') => {
    set(segmentHistoryIndexAtom, (prev) => {
      if (type === 'undo') return prev - 1;
      return prev + 1;
    });

    set(resetControlPanelAtom);
  },
);

export const hasAddedTagAtom = atom((get) => {
  const segment = get(currentSegmentFromHistoryAtom);
  return Boolean(segment && (segment.constituents.length || segment.children.length));
});

export const isSegmentTouchedAtom = atom((get) => {
  const segmentFromAnalysis = get(selectedAnalysisAtom)?.rootSegment ?? null;
  const segmentFromHistory = get(currentSegmentFromHistoryAtom);
  return segmentFromAnalysis !== segmentFromHistory;
});

export const saveHistorySegmentAtom = atom(null, (get, set) => {
  const edit = get(currentSegmentEditAtom);
  if (!edit) return 'missing' as const;

  const result = set(saveSelectedAnalysisSegmentAtom, edit.rootSegment, edit.isAnalyzedByGPT);
  if (result === 'saved') set(resetControlPanelAtom);
  return result;
});
