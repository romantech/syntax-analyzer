import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router';

import {
  type AnalysisPathParams,
  analysisListBySourceAtom,
  selectedAnalysisAtom,
  useSyntaxEditorInitializer,
} from '@/features/syntax-editor';

export const useAnalysisDataLoader = () => {
  const { source, index } = useParams<AnalysisPathParams>();
  const { pathname, state } = useLocation();
  const sentenceId: string | undefined = state?.sentenceId;
  const loaded = useRef<{ pathname: string; sentenceId?: string }>(null);
  const analysisListBySource = useAtomValue(analysisListBySourceAtom);
  const setSelectedAnalysis = useSetAtom(selectedAnalysisAtom);
  const { initializer } = useSyntaxEditorInitializer({ resetOnUnmount: true });

  useEffect(() => {
    if (
      loaded.current?.pathname === pathname &&
      (!sentenceId || loaded.current.sentenceId === sentenceId)
    ) {
      return;
    }

    const analyses = source && analysisListBySource[source];
    // A user's sentence may move to a different index while the confirmation is open.
    const analysis =
      analyses &&
      (sentenceId ? analyses.find(({ id }) => id === sentenceId) : analyses[Number(index)]);

    setSelectedAnalysis(analysis || null);
    initializer();
    loaded.current = analysis ? { pathname, sentenceId: analysis.id } : null;
  }, [analysisListBySource, index, initializer, pathname, sentenceId, setSelectedAnalysis, source]);
};
