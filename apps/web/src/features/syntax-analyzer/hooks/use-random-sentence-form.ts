import { useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { useForm, useWatch } from 'react-hook-form';

import {
  DEFAULT_PICKER_COUNT,
  MAX_PICKER_SENTENCE,
  MIN_PICKER_SENTENCE,
} from '@/features/syntax-analyzer/constants';
import { getRandomSentences } from '../api/get-random-sentences';
import { REMAINING_COUNT_BASE_KEY } from '../api/get-remaining-counts';
import { useQuotaPrompt } from '../components/quota-sharing';
import { randomSentenceFormSchema } from '../schemes/random-sentence-form-schema';

/**
 * yup 스키마의 cast 기능을 이용해 기본값 설정
 * @see https://github.com/orgs/react-hook-form/discussions/1936
 * */
const defaultValues = randomSentenceFormSchema.cast({});

const normalizeSentenceCount = (count: number) =>
  Number.isFinite(count)
    ? Math.min(MAX_PICKER_SENTENCE, Math.max(MIN_PICKER_SENTENCE, Math.trunc(count)))
    : DEFAULT_PICKER_COUNT;

export const useRandomSentenceForm = () => {
  const prompt = useQuotaPrompt();
  const methods = useForm({ defaultValues });
  const sentenceCount = normalizeSentenceCount(
    useWatch({ control: methods.control, name: 'sent_count' }),
  );

  const { data, error, isPending, mutate, variables } = useMutation<
    string[],
    AxiosError,
    { topics: string[]; sent_count: number }
  >({
    mutationFn: getRandomSentences,
    retry: false,
    onSuccess: () => prompt('random_sentence'),
    meta: { invalidateQueries: REMAINING_COUNT_BASE_KEY, suppressErrorToast: true },
  });

  const generateSentences = () => {
    const [topics, inputCount] = methods.getValues(['topics', 'sent_count']);
    const count = normalizeSentenceCount(inputCount);
    methods.setValue('sent_count', count);
    mutate({ topics: [...topics], sent_count: count });
  };

  return {
    methods,
    data,
    generationError: error,
    isPending,
    submittedTopics: variables?.topics,
    sentenceCount,
    generateSentences,
  };
};
