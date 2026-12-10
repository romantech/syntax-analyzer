import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router';

import {
  type AnalysisPathParams,
  isSegmentTouchedAtom,
  sampleSegmentEditsAtom,
  selectedAnalysisAtom,
  type TAnalysis,
  userAnalysisListAtom,
  useSyntaxEditorInitializer,
} from '@/features/syntax-editor';
import { LEGACY_SAMPLE_IDS } from '@/routes/paths';
import { useEditorSamples } from './use-editor-samples';

export const useAnalysisDataLoader = () => {
  const { source, entry } = useParams<AnalysisPathParams>();
  const { pathname, state } = useLocation();
  const sentenceId: string | undefined = state?.sentenceId;
  const loaded = useRef<{ pathname: string; sentenceId: string; sample?: TAnalysis }>(null);
  const samples = useEditorSamples(source === 'sample' || !source);
  const userAnalyses = useAtomValue(userAnalysisListAtom);
  const sampleEdits = useAtomValue(sampleSegmentEditsAtom);
  const setSelectedAnalysis = useSetAtom(selectedAnalysisAtom);
  const selectedAnalysis = useAtomValue(selectedAnalysisAtom);
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const { initializer } = useSyntaxEditorInitializer({ resetOnUnmount: true });
  const sampleId = entry && (/^\d$/.test(entry) ? LEGACY_SAMPLE_IDS[Number(entry)] : entry);
  const sample = source === 'sample' ? samples.data?.find(({ id }) => id === sampleId) : undefined;
  const activeDraft =
    source === 'sample' &&
    selectedAnalysis?.source === 'sample' &&
    selectedAnalysis.id === sampleId &&
    isTouched
      ? selectedAnalysis
      : undefined;

  useEffect(() => {
    if (
      loaded.current?.pathname === pathname &&
      (source !== 'sample' || activeDraft || loaded.current.sample === sample) &&
      (!sentenceId || loaded.current.sentenceId === sentenceId)
    ) {
      return;
    }

    // A user's sentence may move to a different index while the confirmation is open.
    const userAnalysis = sentenceId
      ? userAnalyses.find(({ id }) => id === sentenceId)
      : userAnalyses[Number(entry)];
    const analysis = source === 'user' ? userAnalysis : sample;
    const edit = sample && sampleEdits.get(sample.id);
    const compatibleEdit =
      sample &&
      edit &&
      edit.sentence.length === sample.sentence.length &&
      sample.sentence.every((token, index) => token === edit.sentence[index]);

    setSelectedAnalysis(
      compatibleEdit ? { ...sample, rootSegment: edit.rootSegment } : (analysis ?? null),
    );
    initializer();
    loaded.current = analysis ? { pathname, sentenceId: analysis.id, sample } : null;
  }, [
    activeDraft,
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

  return { source, sample: activeDraft ?? sample, samples };
};
