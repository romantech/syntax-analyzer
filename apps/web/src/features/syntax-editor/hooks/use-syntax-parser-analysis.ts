import { useAtomValue } from 'jotai';

import {
  currentSegmentFromHistoryAtom,
  isCurrentSegmentAiAnalyzedAtom,
  selectedAnalysisAtom,
} from '@/features/syntax-editor';

export const useSyntaxParserAnalysis = () => {
  const analysis = useAtomValue(selectedAnalysisAtom);
  const segment = useAtomValue(currentSegmentFromHistoryAtom);
  const isAnalyzedByGPT = useAtomValue(isCurrentSegmentAiAnalyzedAtom);
  return { analysis, segment, isAnalyzedByGPT };
};
