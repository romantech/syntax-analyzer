import * as yup from 'yup';

import { ENGLISH_INPUT_PATTERN } from '@/base/constants/regex';
import { normalizeEnglishInput } from '@/base/utils/string';
import {
  DEFAULT_PICKER_COUNT,
  MAX_TOPIC_ADDITION,
  MAX_TOPIC_LENGTH,
  MIN_TOPIC_LENGTH,
} from '@/features/syntax-analyzer/constants';

const keywordSchema = yup
  .string()
  .transform((value) => (typeof value === 'string' ? normalizeEnglishInput(value) : value))
  .lowercase()
  .required('validation.keywordRequired')
  .matches(ENGLISH_INPUT_PATTERN, 'validation.englishOnly')
  .min(MIN_TOPIC_LENGTH, 'validation.keywordMin')
  .max(MAX_TOPIC_LENGTH, 'validation.keywordMax');

const topicsSchema = yup
  .array()
  .required()
  .of(keywordSchema)
  .max(MAX_TOPIC_ADDITION, 'validation.topicMax')
  .test('unique', 'validation.topicDuplicate', (list) => {
    return list.length === new Set(list).size;
  })
  .ensure(); // 기본값 빈 배열로 설정하고 null/undefined 는 빈 배열로 변환

export const randomSentenceFormSchema = yup.object({
  sent_count: yup.number().required().default(DEFAULT_PICKER_COUNT),
  topics: topicsSchema,
  keyword: keywordSchema.default(''),
});

export const addTopicSchema = yup.object({
  keyword: keywordSchema,
  topics: topicsSchema,
});

export type RandomSentenceFormValues = yup.InferType<typeof randomSentenceFormSchema>;
