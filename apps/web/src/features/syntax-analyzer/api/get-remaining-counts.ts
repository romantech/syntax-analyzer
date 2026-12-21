import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { useSyncExternalStore } from 'react';

import { axios } from '@/lib/axios';
import { hasStatisticsConsent, subscribeToSharing } from '@/lib/product-analytics';

export type QuotaFeature = 'analysis' | 'random_sentence' | 'explanation';

export type RemainingCountResponse = {
  sharingAvailable?: QuotaFeature[];
  limits?: { analysis: number; random_sentence: number; explanation: number };
  analysis: number;
  explanation?: number;
  random_sentence: number;
};

export const getRemainingCounts = async (signal?: AbortSignal) => {
  const read = () => axios.get<RemainingCountResponse>('analyzer/remaining-counts', { signal });
  const { data } = await read();
  // The first lookup issues a signed grant. Retry once to verify the browser kept it.
  if (!data.limits && hasStatisticsConsent()) return (await read()).data;
  return data;
};

export const REMAINING_COUNT_BASE_KEY = ['remaining-counts'];

export const useRemainingCountQuery = <TData = RemainingCountResponse>(
  options?: Partial<UseQueryOptions<RemainingCountResponse, AxiosError, TData>>,
) => {
  const sharing = useSyncExternalStore(subscribeToSharing, hasStatisticsConsent);
  return useQuery({
    queryKey: [...REMAINING_COUNT_BASE_KEY, sharing],
    gcTime: 0,
    queryFn: ({ signal }) => getRemainingCounts(signal),
    ...options,
  });
};
