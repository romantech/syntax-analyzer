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
import { stripLanguagePrefix } from '@/i18n/languages';
import { getSyntaxEditorPath, LEGACY_SAMPLE_IDS, SITE_URLS } from '@/routes/paths';
import { readStoredUserAnalyses } from '../store/analysis-store';
import { useEditorSamples } from './use-editor-samples';

const lastOpenedEditorPathKey = 'syntax-analyzer-last-editor-path';

function getLastOpenedEditorPath() {
  try {
    return window.sessionStorage.getItem(lastOpenedEditorPathKey);
  } catch {
    return null;
  }
}

function findLastOpenedUserAnalysis(path: string | null) {
  if (!path?.startsWith(`${SITE_URLS.EDITOR.ROOT}/user/`)) return undefined;

  try {
    // The list atom can still be refreshing when /editor first renders.
    return readStoredUserAnalyses().find(({ id }) => getSyntaxEditorPath('user', id) === path);
  } catch {
    return undefined;
  }
}

export const useAnalysisDataLoader = () => {
  const { source, entry } = useParams<AnalysisPathParams>();
  const { pathname } = useLocation();
  const basePath = stripLanguagePrefix(pathname);
  const loaded = useRef<{ pathname: string; sample?: TAnalysis }>(null);
  const lastOpenedPath = source ? null : getLastOpenedEditorPath();
  const lastOpenedUserAnalysis = findLastOpenedUserAnalysis(lastOpenedPath);
  const needsEntrySample = !source && !lastOpenedUserAnalysis;
  const samples = useEditorSamples(source === 'sample' || needsEntrySample);
  // A cached list can still contain a removed sample. Only redirect after this visit's fetch.
  const loadingSamples =
    samples.isFetching || samples.isPending || (needsEntrySample && !samples.isFetchedAfterMount);
  const entrySample =
    needsEntrySample && !loadingSamples && samples.isSuccess
      ? (samples.data.find(({ id }) => getSyntaxEditorPath('sample', id) === lastOpenedPath) ??
        samples.data[0])
      : undefined;
  const editorEntry = lastOpenedUserAnalysis ?? entrySample;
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
      loaded.current?.pathname === basePath &&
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
    loaded.current = analysis ? { pathname: basePath, sample } : null;
    if (analysis) {
      try {
        window.sessionStorage.setItem(
          lastOpenedEditorPathKey,
          getSyntaxEditorPath(analysis.source, analysis.id),
        );
      } catch {
        // The editor still works when session storage is unavailable.
      }
    }
  }, [
    activeDraft,
    basePath,
    initializer,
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
    loadingSamples,
    editorEntry,
    userAnalysisMissing: source === 'user' && !userAnalysis && !selectedAnalysis,
  };
};
