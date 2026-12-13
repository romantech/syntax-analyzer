import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { TAnalysis } from '@/features/syntax-editor/types/analysis';
import i18n from '@/i18n';
import type { Language } from '@/i18n/languages';
import { axios } from '@/lib/axios';
import { showToast } from '@/lib/toast';
import {
  deleteUserExplanations,
  explanationKey,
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

export function useExplanationBadges(language: Language) {
  const { data } = useQuery({
    queryKey: badgeQueryKey,
    networkMode: 'always',
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: readExplanationBadges,
  });
  return (analysis: TAnalysis) => data?.get(JSON.stringify(explanationKey(analysis, language)));
}

export function useExplanation(analysis: TAnalysis, language: Language) {
  const client = useQueryClient();
  const key = explanationKey(analysis, language);
  const queryKey = ['explanation', ...key];
  const saved = useQuery({
    queryKey,
    networkMode: 'always',
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: () => readExplanation(key),
  });
  const request = useQuery({
    queryKey: [...queryKey, 'request'],
    // Only an explicit click may spend a credit, including after a reconnect.
    enabled: false,
    retry: false,
    networkMode: 'always',
    gcTime: 30 * 60 * 1000,
    queryFn: async ({ signal }) => {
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
