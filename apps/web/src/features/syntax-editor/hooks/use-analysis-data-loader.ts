import { useAtom, useAtomValue } from 'jotai';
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
  const { pathname } = useLocation();
  const loaded = useRef<{ pathname: string; sample?: TAnalysis }>(null);
  const samples = useEditorSamples(source === 'sample' || !source);
  const userAnalyses = useAtomValue(userAnalysisListAtom);
  const sampleEdits = useAtomValue(sampleSegmentEditsAtom);
  const [selectedAnalysis, setSelectedAnalysis] = useAtom(selectedAnalysisAtom);
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const { initializer } = useSyntaxEditorInitializer({ resetOnUnmount: true });
  const sampleId = entry && (/^\d$/.test(entry) ? LEGACY_SAMPLE_IDS[Number(entry)] : entry);
  const sample = source === 'sample' ? samples.data?.find(({ id }) => id === sampleId) : undefined;
  const userAnalysis =
    source === 'user' && entry
      ? (userAnalyses.find(({ id }) => id === entry) ??
        (/^(0|[1-9]\d*)$/.test(entry) ? userAnalyses[Number(entry)] : undefined))
      : undefined;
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
      (source !== 'sample' || activeDraft || loaded.current.sample === sample)
    ) {
      return;
    }

    const analysis = userAnalysis ?? sample;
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
    loaded.current = analysis ? { pathname, sample } : null;
  }, [
    activeDraft,
    initializer,
    pathname,
    sample,
    sampleEdits,
    setSelectedAnalysis,
    source,
    userAnalysis,
  ]);

  return {
    source,
    sample: activeDraft ?? sample,
    samples,
    userAnalysisMissing: source === 'user' && !userAnalysis && !selectedAnalysis,
  };
};
