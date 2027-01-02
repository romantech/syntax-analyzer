import * as yup from 'yup';

import { ENGLISH_INPUT_PATTERN, TWO_WORDS_PATTERN } from '@/base/constants/regex';
import { normalizeEnglishInput } from '@/base/utils/string';
import { MAX_SENTENCE_LENGTH } from '@/features/syntax-analyzer/constants';

const normalizeString = (value: unknown) =>
  typeof value === 'string' ? normalizeEnglishInput(value) : value;

export const englishInputSchema = yup
  .string()
  .transform(normalizeString)
  .matches(ENGLISH_INPUT_PATTERN, 'validation.englishOnly');

export const englishSentenceSchema = yup
  .string()
  .transform(normalizeString)
  .required('validation.sentenceRequired')
  .max(MAX_SENTENCE_LENGTH, 'validation.sentenceMax')
  .matches(ENGLISH_INPUT_PATTERN, 'validation.englishOnly')
  .matches(TWO_WORDS_PATTERN, 'validation.sentenceMin');
