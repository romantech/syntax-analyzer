import * as yup from 'yup';

import { ENGLISH_INPUT_PATTERN, TWO_WORDS_PATTERN } from '@/base/constants/regex';
import { MAX_SENTENCE_LENGTH } from '@/features/syntax-analyzer/constants';

export const englishInputSchema = yup
  .string()
  .trim()
  .matches(ENGLISH_INPUT_PATTERN, 'validation.englishOnly');

export const englishSentenceSchema = yup
  .string()
  .trim()
  .max(MAX_SENTENCE_LENGTH, 'validation.sentenceMax')
  .concat(englishInputSchema)
  .matches(TWO_WORDS_PATTERN, 'validation.sentenceMin');
