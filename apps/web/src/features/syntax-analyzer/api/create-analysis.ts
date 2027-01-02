import { type QueryClient, type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { isCancel } from 'axios';

import type { TAnalysis } from '@/features/syntax-editor';
import { axios } from '@/lib/axios';

export type CreateAnalysisResponse = TAnalysis;
export type CreateAnalysisPayload = {
  sentence: string[];
};

let activeAnalysisController: AbortController | null = null;

export const createAnalysis = async ({ sentence }: CreateAnalysisPayload) => {
  const controller = new AbortController();
  activeAnalysisController = controller;
  try {
    // Keep the request compatible with API deployments that still require a model key.
    const { data } = await axios.post<CreateAnalysisResponse>(
      'analyzer',
      { sentence, model: 'fast-ft' },
      { signal: controller.signal },
    );
    return data;
  } finally {
    if (activeAnalysisController === controller) activeAnalysisController = null;
  }
};

export const cancelPendingAnalysis = (queryClient: QueryClient) => {
  activeAnalysisController?.abort();
  activeAnalysisController = null;
  const cache = queryClient.getMutationCache();
  for (const mutation of cache.findAll({ mutationKey: CREATE_ANALYSIS_BASE_KEY, exact: true })) {
    if (mutation.state.status === 'pending') cache.remove(mutation);
  }
};

export const isAnalysisCanceled = (error: unknown) => isCancel(error);

/**
 * TData : mutation 함수 실행 결과 타입
 * TError: mutation 함수 에러 타입
 * TVariables: mutation 함수 파라미터 타입
 * TOnMutateResult: onMutate 콜백 함수 리턴 타입
 * */
export const CREATE_ANALYSIS_BASE_KEY = ['analysis'];

export const useCreateAnalysisMutation = <TOnMutateResult = unknown>(
  options?: UseMutationOptions<
    CreateAnalysisResponse,
    AxiosError,
    CreateAnalysisPayload,
    TOnMutateResult
  >,
) => {
  return useMutation({
    mutationFn: createAnalysis,
    mutationKey: CREATE_ANALYSIS_BASE_KEY,
    ...options,
  });
};
