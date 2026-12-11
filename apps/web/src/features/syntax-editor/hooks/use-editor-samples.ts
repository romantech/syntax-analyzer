import { useQuery } from '@tanstack/react-query';

import type { TAnalysis } from '@/features/syntax-editor/types/analysis';
import { axios } from '@/lib/axios';

export const useEditorSamples = (enabled: boolean) =>
  useQuery({
    queryKey: ['editor-samples'],
    enabled,
    staleTime: 0,
    networkMode: 'always',
    queryFn: async ({ signal }) => {
      const { data } = await axios.get<TAnalysis[]>('editor/samples', {
        signal,
        timeout: 10_000,
        withCredentials: false,
        headers: { 'X-Analyzer-Browser': null },
      });
      if (!Array.isArray(data)) throw new Error('Invalid editor samples response.');
      return data;
    },
  });
