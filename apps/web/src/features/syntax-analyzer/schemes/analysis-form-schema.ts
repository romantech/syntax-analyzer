import {
  MAX_ANALYSIS_TOKEN_LENGTH,
  MAX_ANALYSIS_TOKENS,
} from 'syntax-analyzer-shared/analysis-limits.js';
import * as yup from 'yup';
import { tokenizeAnalysisSentence } from '../helpers/tokenize-analysis-sentence';
import { englishSentenceSchema } from './english-sentence-schema';

export const addSentenceFormSchema = yup.object({
  sentence: englishSentenceSchema.required('validation.sentenceRequired').ensure(),
});

export function getAnalysisTokenError(tokens: readonly string[]) {
  if (tokens.length < 2) return 'validation.sentenceMin';
  if (tokens.length > MAX_ANALYSIS_TOKENS) return 'validation.sentenceTokenMax';
  if (tokens.some((token) => token.length > MAX_ANALYSIS_TOKEN_LENGTH)) {
    return 'validation.sentenceTokenLength';
  }
}

export const createAnalysisFormSchema = yup.object({
  sentence: englishSentenceSchema.ensure().test('analysis-tokens', (sentence, context) => {
    const message = getAnalysisTokenError(tokenizeAnalysisSentence(sentence));
    return message ? context.createError({ message }) : true;
  }),
});
