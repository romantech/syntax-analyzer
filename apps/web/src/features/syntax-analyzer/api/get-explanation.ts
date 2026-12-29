import { skipToken, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TAnalysis } from '@/features/syntax-editor/types/analysis';
import i18n from '@/i18n';
import type { Language } from '@/i18n/languages';
import { axios } from '@/lib/axios';
import { showToast } from '@/lib/toast';
import {
  deleteUserExplanations,
  explanationKey,
  hasExplanationDetails,
  readExplanation,
  readExplanationBadges,
  saveExplanation,
} from './explanation-storage';
import { REMAINING_COUNT_BASE_KEY } from './get-remaining-counts';

export type ExplanationItem = {
  term: string;
  ipa?: string;
  partOfSpeech: string | null;
  meaning: string;
  detail: string;
  example: string | null;
  indices: number[];
};

export type Explanation = {
  translation: string;
  words: ExplanationItem[];
  expressions: ExplanationItem[];
  grammar: ExplanationItem[];
};

const badgeQueryKey = ['explanation-badges'];

export function useDeleteUserExplanations() {
  const client = useQueryClient();
  return async (id?: string) => {
    client.removeQueries({
      queryKey: id === undefined ? ['explanation', 'user'] : ['explanation', 'user', id],
    });
    try {
      await deleteUserExplanations(id);
      void client.invalidateQueries({ queryKey: badgeQueryKey });
    } catch {
      showToast({ title: i18n.t('explanation.deleteError'), status: 'error' });
    }
  };
}

export function useExplanationBadges(language: Language, samples: TAnalysis[]) {
  // Observe only results already loaded by the editor. Opening the list must not fetch notes.
  const reviewed = useQueries({
    queries: samples.map((sample) => ({
      queryKey: ['explanation', ...explanationKey(sample, language)],
      queryFn: skipToken,
      select: (result: Explanation) => (hasExplanationDetails(result) ? 'notes' : 'translation'),
    })),
  });
  const { data } = useQuery({
    queryKey: badgeQueryKey,
    networkMode: 'always',
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: readExplanationBadges,
  });
  return (analysis: TAnalysis, index: number) =>
    (analysis.source === 'sample' ? reviewed[index]?.data : undefined) ??
    data?.get(JSON.stringify(explanationKey(analysis, language)));
}

type SampleExplanation = Pick<TAnalysis, 'id' | 'sentence'> & {
  language: Language;
  explanation: Explanation;
};

async function readSampleExplanation(analysis: TAnalysis, language: Language, signal: AbortSignal) {
  try {
    const { data } = await axios.get<SampleExplanation>('editor/sample-explanation', {
      params: { id: analysis.id, language },
      signal,
      timeout: 10_000,
      withCredentials: false,
      headers: { 'X-Analyzer-Browser': null },
    });
    // The catalog may have changed between the list and detail requests.
    if (
      data.id !== analysis.id ||
      data.language !== language ||
      JSON.stringify(data.sentence) !== JSON.stringify(analysis.sentence) ||
      !data.explanation?.translation ||
      ![data.explanation.words, data.explanation.expressions, data.explanation.grammar].every(
        Array.isArray,
      )
    )
      throw new Error('Invalid sample explanation.');
    return data.explanation;
  } catch (error) {
    signal.throwIfAborted();
    const previous = await readExplanation(explanationKey(analysis, language));
    if (previous) return previous;
    throw error;
  }
}

export function useExplanation(analysis: TAnalysis, language: Language) {
  const client = useQueryClient();
  const sample = analysis.source === 'sample';
  const key = explanationKey(analysis, language);
  const queryKey = ['explanation', ...key];
  const saved = useQuery({
    queryKey,
    networkMode: 'always',
    staleTime: 0,
    refetchOnWindowFocus: !sample,
    retry: false,
    queryFn: sample
      ? ({ signal }) => readSampleExplanation(analysis, language, signal)
      : () => readExplanation(key),
  });
  const request = useQuery({
    queryKey: [...queryKey, 'request'],
    // Only an explicit click may spend a credit, including after a reconnect.
    enabled: false,
    retry: false,
    networkMode: 'always',
    gcTime: 30 * 60 * 1000,
    queryFn: sample
      ? skipToken
      : async ({ signal }) => {
          const { data } = await axios.post<Explanation>(
            'analyzer/explanation',
            { sentence: analysis.sentence, language },
            { signal },
          );
          try {
            await saveExplanation(key, data);
            client.setQueryData(queryKey, data);
            void client.invalidateQueries({ queryKey: badgeQueryKey });
          } catch {
            showToast({ title: i18n.t('explanation.saveError'), status: 'error' });
          }
          return data;
        },
    meta: { invalidateQueries: REMAINING_COUNT_BASE_KEY },
  });
  return { saved, request, data: saved.data ?? request.data };
}
