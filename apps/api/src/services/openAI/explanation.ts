import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { OutputParserException } from '@langchain/core/output_parsers';
import {
  ContentFilterFinishReasonError,
  LengthFinishReasonError,
} from 'openai/core/error';
import { z } from 'zod';
import { $ZodError } from 'zod/v4/core';
import { throwCustomError } from '@/utils/customError';
import type { CreateChatModel } from './openAIUtils';

export const explanationLanguages = ['ko', 'en', 'ja', 'zh-Hans'] as const;
export type ExplanationRequest = {
  sentence: string[];
  language: (typeof explanationLanguages)[number];
};

const item = z.object({
  term: z.string(),
  partOfSpeech: z.string().nullable(),
  meaning: z.string(),
  detail: z.string(),
  example: z.string().nullable(),
  indices: z.array(z.int()),
});
const word = item.extend({
  ipa: z
    .string()
    .describe(
      'General American IPA of the displayed term for this sense and part of speech, with stress and enclosing slashes, e.g. /prəˈpoʊz/ for propose.',
    ),
});
const schema = z.object({
  translation: z.string(),
  words: z.array(word),
  expressions: z.array(item),
  grammar: z.array(item),
});

const invalidOutput = () =>
  throwCustomError(
    'Invalid sentence explanation.',
    502,
    'invalid-model-output',
  );

export async function generateExplanation(
  createModel: CreateChatModel,
  model: string,
  { sentence, language }: ExplanationRequest,
  prompt: string,
  signal: AbortSignal,
) {
  const llm = createModel({
    model,
    reasoning: { effort: 'none' },
    maxTokens: 2400,
    useResponsesApi: false,
  }).withStructuredOutput(schema, {
    name: 'sentence_explanation',
    method: 'jsonSchema',
    strict: true,
  });
  const tokens = sentence.map((text, index) => [index, text]);
  const result = await llm
    .invoke(
      [
        new SystemMessage(`${prompt}\nTarget language: ${language}.`),
        new HumanMessage(JSON.stringify(tokens)),
      ],
      { signal },
    )
    .catch((error: unknown) => {
      if (
        error instanceof SyntaxError ||
        error instanceof $ZodError ||
        error instanceof OutputParserException ||
        error instanceof LengthFinishReasonError ||
        error instanceof ContentFilterFinishReasonError
      )
        return invalidOutput();
      throw error;
    });
  signal.throwIfAborted();
  return parseExplanation(result, sentence) ?? invalidOutput();
}

export function parseExplanation(result: unknown, sentence: string[]) {
  const parsed = schema.safeParse(result);
  if (!parsed.success) return null;
  const { translation, words, expressions, grammar } = parsed.data;
  if (
    !translation.trim() ||
    words.length > 5 ||
    expressions.length > 3 ||
    grammar.length > 2 ||
    words.some(
      (word) =>
        !word.partOfSpeech?.trim() ||
        !/^\/[^/\s]+\/$/u.test(word.ipa) ||
        word.indices.length !== 1,
    )
  ) {
    return null;
  }
  for (const entry of [...words, ...expressions, ...grammar]) {
    const { term, meaning, detail, indices } = entry;
    if (
      !term.trim() ||
      !meaning.trim() ||
      !detail.trim() ||
      !indices.length ||
      indices.some(
        (n, i) =>
          !sentence[n] ||
          !/[\p{L}\p{N}]/u.test(sentence[n]) ||
          (i > 0 && n <= indices[i - 1]),
      )
    ) {
      return null;
    }
  }
  return parsed.data;
}
