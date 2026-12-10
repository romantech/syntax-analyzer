import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router';

import {
  type AnalysisPathParams,
  sampleSegmentEditsAtom,
  selectedAnalysisAtom,
  userAnalysisListAtom,
  useSyntaxEditorInitializer,
} from '@/features/syntax-editor';
import { LEGACY_SAMPLE_IDS } from '@/routes/paths';
import { useEditorSamples } from './use-editor-samples';

export const useAnalysisDataLoader = () => {
  const { source, entry } = useParams<AnalysisPathParams>();
  const { pathname, state } = useLocation();
  const sentenceId: string | undefined = state?.sentenceId;
  const loaded = useRef<{ pathname: string; sentenceId?: string }>(null);
  const samples = useEditorSamples(source === 'sample' || !source);
  const userAnalyses = useAtomValue(userAnalysisListAtom);
  const sampleEdits = useAtomValue(sampleSegmentEditsAtom);
  const setSelectedAnalysis = useSetAtom(selectedAnalysisAtom);
  const { initializer } = useSyntaxEditorInitializer({ resetOnUnmount: true });
  const sampleId = entry && (/^\d$/.test(entry) ? LEGACY_SAMPLE_IDS[Number(entry)] : entry);
  const sample = source === 'sample' ? samples.data?.find(({ id }) => id === sampleId) : undefined;

  useEffect(() => {
    if (
      loaded.current?.pathname === pathname &&
      (source !== 'sample' || sample) &&
      (!sentenceId || loaded.current.sentenceId === sentenceId)
    ) {
      return;
    }

    // A user's sentence may move to a different index while the confirmation is open.
    const userAnalysis = sentenceId
      ? userAnalyses.find(({ id }) => id === sentenceId)
      : userAnalyses[Number(entry)];
    const analysis = source === 'user' ? userAnalysis : sample;
    const editedRoot = sample && sampleEdits.get(sample.id);

    setSelectedAnalysis(
      analysis && editedRoot ? { ...analysis, rootSegment: editedRoot } : (analysis ?? null),
    );
    initializer();
    loaded.current = analysis ? { pathname, sentenceId: analysis.id } : null;
  }, [
    entry,
    initializer,
    pathname,
    sample,
    sampleEdits,
    sentenceId,
    setSelectedAnalysis,
    source,
    userAnalyses,
  ]);

  return { source, sample, samples };
};
