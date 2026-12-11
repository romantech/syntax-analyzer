import type { RandomSentenceFormValues } from '@/features/syntax-analyzer';
import { axios, paramsSerializer } from '@/lib/axios';

type RandomSentenceParams = Omit<RandomSentenceFormValues, 'keyword'>;

export const getRandomSentences = async (params: RandomSentenceParams) => {
  const { data } = await axios.get<string[]>('analyzer/random-sentences', {
    params,
    paramsSerializer,
  });
  return data;
};
