import { yupResolver } from '@hookform/resolvers/yup';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { type InferType, ValidationError } from 'yup';

import {
  createAnalysisFormSchema,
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
import { showToast } from '@/lib';
import { getSyntaxEditorPath } from '@/routes';
import { tokenizeAnalysisSentence } from '../helpers/tokenize-analysis-sentence';
import { addSentenceFormSchema } from '../schemes/analysis-form-schema';

export type AnalysisFormValues = InferType<typeof createAnalysisFormSchema>;

type Confirmation = { action: 'analyze' | 'add' | 'replace'; sentence: string };

function saveUserAnalysis(analysis: TAnalysis) {
  const saved = analysisStore.set(addUserAnalysisActionAtom, analysis);
  if (!saved) showToast({ title: i18n.t('editor.sentenceChangesSaveError'), status: 'error' });
  return saved;
}

export const useAnalysisForm = (onSentenceAdded: () => void) => {
  const navigate = useNavigate();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const { data: remainingCount } = useRemainingCountQuery({
    select: ({ analysis }) => analysis,
  });
  const canAnalyze = remainingCount !== undefined && remainingCount > 0;

  const form = useForm({
    resolver: yupResolver(createAnalysisFormSchema),
    defaultValues: createAnalysisFormSchema.cast({}),
  });

  const { mutate, isPending } = useCreateAnalysisMutation({
    onSuccess: (data) => {
      const analysis = updateAnalysisMetaData(data);
      if (!saveUserAnalysis(analysis)) return;

      navigate(getSyntaxEditorPath('user', analysis.id));
      showToast({ title: i18n.t('analyzer.success'), status: 'success', duration: 4000 });
    },
    meta: { invalidateQueries: REMAINING_COUNT_BASE_KEY },
  });

  const { clearErrors, getValues, handleSubmit, resetField, setError, setFocus, setValue } = form;

  const onSubmit = handleSubmit(({ sentence }) => {
    if (canAnalyze) setConfirmation({ action: 'analyze', sentence });
  });

  const onAddSentence = () => {
    try {
      const { sentence } = addSentenceFormSchema.validateSync(getValues());
      setConfirmation({ action: 'add', sentence });
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      setError('sentence', { type: 'manual', message: error.message }, { shouldFocus: true });
    }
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
      case 'add':
        if (!saveUserAnalysis(generateAnalysis(sentence, 'user'))) break;
        resetField('sentence');
        onSentenceAdded();
        showToast({ title: i18n.t('analyzer.added'), status: 'success' });
        break;
      case 'replace':
        fillSentence(sentence);
        break;
    }
  };

  return {
    ...form,
    canAnalyze,
    closeConfirmation,
    confirmation,
    isPending,
    onAddSentence,
    onConfirm,
    onSubmit,
    onUseSentence,
    remainingCount,
  };
};
