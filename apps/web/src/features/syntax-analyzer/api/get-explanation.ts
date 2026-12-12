import { useQuery } from '@tanstack/react-query';
import type { Language } from '@/i18n/languages';
import { axios } from '@/lib/axios';
import { REMAINING_COUNT_BASE_KEY } from './get-remaining-counts';

export type ExplanationItem = {
  term: string;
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

export function useExplanation(sentence: string[], language: Language) {
  return useQuery({
    queryKey: ['explanation', 2, language, sentence],
    // Only an explicit click may spend a credit, including after a reconnect.
    enabled: false,
    retry: false,
    networkMode: 'always',
    gcTime: 30 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const { data } = await axios.post<Explanation>(
        'analyzer/explanation',
        { sentence, language },
        { signal },
      );
      return data;
    },
    meta: { invalidateQueries: REMAINING_COUNT_BASE_KEY },
  });
}
