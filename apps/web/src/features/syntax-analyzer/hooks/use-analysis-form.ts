import { yupResolver } from '@hookform/resolvers/yup';
import { type MutationState, useMutationState } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { type InferType, ValidationError } from 'yup';

import {
  CREATE_ANALYSIS_BASE_KEY,
  createAnalysisFormSchema,
  isAnalysisCanceled,
  REMAINING_COUNT_BASE_KEY,
  useCreateAnalysisMutation,
  useRemainingCountQuery,
} from '@/features/syntax-analyzer';
import {
  generateAnalysis,
  updateAnalysisMetaData,
} from '@/features/syntax-editor/helpers/analysis';
import {
  addUserAnalysisActionAtom,
  analysisStore,
} from '@/features/syntax-editor/store/analysis-store';
import type { TAnalysis } from '@/features/syntax-editor/types/analysis';
import i18n from '@/i18n';
import { getLanguageFromPathname, stripLanguagePrefix } from '@/i18n/languages';
import {
  cancelPendingSharingBanner,
  prepareSharingBanner,
  trackAnalysis,
} from '@/lib/product-analytics';
import { showToast } from '@/lib/toast';
import { getSyntaxEditorPath, router, SITE_URLS } from '@/routes';
import { useQuotaPrompt } from '../components/quota-sharing';
import {
  clearAnalyzerDraft,
  notifyAnalyzerListTab,
  readAnalyzerDraft,
  readAnalyzerListTab,
  subscribeAnalyzerDraftClear,
  writeAnalyzerDraft,
} from '../helpers/analyzer-session';
import { tokenizeAnalysisSentence } from '../helpers/tokenize-analysis-sentence';
import { addSentenceFormSchema } from '../schemes/analysis-form-schema';

export type AnalysisFormValues = InferType<typeof createAnalysisFormSchema>;

type Confirmation = { action: 'analyze' | 'replace'; sentence: string };

function saveUserAnalysis(analysis: TAnalysis) {
  const saved = analysisStore.set(addUserAnalysisActionAtom, analysis);
  if (!saved) showToast({ title: i18n.t('editor.sentenceChangesSaveError'), status: 'error' });
  return saved;
}

export const useAnalysisForm = (onSentenceAdded: () => void) => {
  const prompt = useQuotaPrompt();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const {
    data: remainingCount,
    isPending: isQuotaPending,
    isLoadingError: isQuotaError,
  } = useRemainingCountQuery({
    select: ({ analysis }) => analysis,
  });
  const canAnalyze = remainingCount !== undefined && remainingCount > 0;

  const [initialDraft] = useState(readAnalyzerDraft);
  const form = useForm({
    resolver: yupResolver(createAnalysisFormSchema),
    defaultValues: { sentence: initialDraft },
  });

  const { clearErrors, getValues, handleSubmit, resetField, setError, setFocus, setValue, watch } =
    form;

  useEffect(() => {
    const { unsubscribe } = watch(({ sentence }) => {
      writeAnalyzerDraft(sentence ?? '');
    });
    return unsubscribe;
  }, [watch]);

  useEffect(
    () =>
      subscribeAnalyzerDraftClear((expectedDraft) => {
        if (expectedDraft === undefined || getValues('sentence') === expectedDraft) {
          resetField('sentence', { defaultValue: '' });
        }
      }),
    [getValues, resetField],
  );

  // A new form can mount while the original request is still pending.
  const lastAnalysis = useMutationState<
    MutationState<unknown, AxiosError, unknown, { draft: string }>
  >({
    filters: { mutationKey: CREATE_ANALYSIS_BASE_KEY, exact: true },
  }).at(-1);
  const analysisError =
    lastAnalysis?.error && !isAnalysisCanceled(lastAnalysis.error) ? lastAnalysis.error : undefined;

  const { mutate } = useCreateAnalysisMutation({
    onMutate: () => ({
      draft: getValues('sentence'),
      location: router.state.location,
      finish: trackAnalysis('analyzer'),
    }),
    onError: (error, _variables, request) => {
      if (isAnalysisCanceled(error)) return;
      request?.finish?.(error);
      if (stripLanguagePrefix(router.state.location.pathname) !== SITE_URLS.ANALYZER.ROOT) {
        showToast({ title: i18n.t('common.requestError'), status: 'error' });
      }
    },
    onSuccess: (data, _variables, request) => {
      const receivedAt = performance.now();
      const analysis = updateAnalysisMetaData(data);
      const saved = saveUserAnalysis(analysis);
      request?.finish?.(saved ? 'saved' : 'storage-error', receivedAt);
      if (!saved) return;

      clearAnalyzerDraft(request?.draft);
      showToast({ title: i18n.t('analyzer.success'), status: 'success', duration: 4000 });

      // Going back to the analyzer creates a new location even at the same URL.
      const { location, navigation } = router.state;
      if (location === request?.location && navigation.state === 'idle') {
        const path = getSyntaxEditorPath(
          'user',
          analysis.id,
          getLanguageFromPathname(location.pathname),
        );
        prepareSharingBanner(analysis.id, path);
        void router.navigate(path).then(
          () => {
            if (router.state.location.pathname !== path) cancelPendingSharingBanner(analysis.id);
            prompt('analysis', { path });
          },
          () => cancelPendingSharingBanner(analysis.id),
        );
      } else if (readAnalyzerListTab() === null) {
        notifyAnalyzerListTab('user');
      }
    },
    meta: { invalidateQueries: REMAINING_COUNT_BASE_KEY, suppressErrorToast: true },
  });

  const onSubmit = handleSubmit(({ sentence }) => {
    if (!canAnalyze) return;
    if (analysisError && getValues('sentence') === lastAnalysis?.context?.draft) {
      mutate({ sentence: tokenizeAnalysisSentence(sentence) });
      return;
    }
    setConfirmation({ action: 'analyze', sentence });
  });

  const onAddSentence = () => {
    try {
      const { sentence } = addSentenceFormSchema.validateSync(getValues());
      if (!saveUserAnalysis(generateAnalysis(sentence, 'user'))) return;
      clearAnalyzerDraft();
      clearErrors('sentence');
      onSentenceAdded();
      showToast({ title: i18n.t('analyzer.added'), status: 'success' });
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      setError('sentence', { type: 'manual', message: error.message }, { shouldFocus: true });
    }
  };

  const clearSentence = () => {
    clearAnalyzerDraft();
    clearErrors('sentence');
    setFocus('sentence');
  };

  const fillSentence = (sentence: string) => {
    setValue('sentence', sentence, { shouldDirty: true });
    clearErrors('sentence');
    setFocus('sentence');
  };

  const onUseSentence = (sentence: string) => {
    const current = getValues('sentence').trim();
    if (current && current !== sentence) {
      setConfirmation({ action: 'replace', sentence });
      return;
    }
    fillSentence(sentence);
  };

  const closeConfirmation = () => setConfirmation(null);
  const onConfirm = () => {
    if (!confirmation) return;
    closeConfirmation();

    const { action, sentence } = confirmation;
    switch (action) {
      case 'analyze':
        if (canAnalyze) mutate({ sentence: tokenizeAnalysisSentence(sentence) });
        break;
      case 'replace':
        fillSentence(sentence);
        break;
    }
  };

  return {
    ...form,
    analysisError,
    canAnalyze,
    clearSentence,
    closeConfirmation,
    confirmation,
    isPending: lastAnalysis?.status === 'pending',
    isQuotaError,
    isQuotaPending,
    onAddSentence,
    onConfirm,
    onSubmit,
    onUseSentence,
    remainingCount,
    submittedDraft: lastAnalysis?.context?.draft,
  };
};
