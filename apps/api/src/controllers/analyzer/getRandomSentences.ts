import { HumanMessage } from '@langchain/core/messages';
import { OutputParserException } from '@langchain/core/output_parsers';
import { SystemMessagePromptTemplate } from '@langchain/core/prompts';
import type { RequestHandler } from 'express';
import { matchedData } from 'express-validator';
import { $ZodError } from 'zod/v4/core';
import type { AnalyzerDependencies } from '@/config/createServer';
import {
  ERROR_MESSAGES,
  type RandomSentenceParams,
  sentencesSchema,
} from '@/constants';
import { handleValidationErrors } from '@/middlewares/handleValidationErrors';
import { identifyAnalyzerClient } from '@/middlewares/identifyAnalyzerClient';
import { RANDOM_SENTENCE_CONFIG } from '@/services/openAI/openAI';
import { randomSentenceGuidance } from '@/services/openAI/randomSentenceGuidance';
import { readAnalyzerModel } from '@/services/redis/analyzerModel';
import { ANALYZER_REDIS_SCHEMA } from '@/services/redis/redisKeys';
import { throwCustomError } from '@/utils';
import {
  checkMaxCharField,
  checkSentenceCountField,
  checkTopicsField,
} from '@/validators';

const { IP_UNIDENTIFIABLE, RETRIEVE_FAILED } = ERROR_MESSAGES;
const { KEYS, FIELDS } = ANALYZER_REDIS_SCHEMA;
const RANDOM_SENTENCE_COST = 1;

const invalidOutput = () =>
  throwCustomError('Invalid generated sentences.', 502, 'invalid-model-output');

export const getRandomSentences: RequestHandler[] = [
  checkMaxCharField,
  checkTopicsField,
  checkSentenceCountField,
  handleValidationErrors,
  identifyAnalyzerClient,
  async (req, res) => {
    const client =
      req.analyzerClient ?? throwCustomError(IP_UNIDENTIFIABLE, 400);
    const query = matchedData<RandomSentenceParams>(req);
    const { analyzer, analyzerQuota, analyzerRequests } = req.app.locals;
    const sentences = await analyzerRequests.run(res, (signal) =>
      analyzerQuota.withAnalyzerQuota(
        client,
        FIELDS.RANDOM_SENTENCE,
        RANDOM_SENTENCE_COST,
        () => generateRandomSentences(analyzer, query, signal),
        signal,
      ),
    );

    res.status(200).json(sentences);
  },
];

const generateRandomSentences = async (
  { redis, createModel }: AnalyzerDependencies,
  query: RandomSentenceParams,
  signal: AbortSignal,
) => {
  const [model, template] = await Promise.all([
    readAnalyzerModel(redis, FIELDS.RANDOM_SENTENCE),
    redis.hget(KEYS.PROMPT, FIELDS.RANDOM_SENTENCE),
  ]);
  if (!template?.trim())
    return throwCustomError(RETRIEVE_FAILED('template'), 500);
  const { sent_count, max_chars, topics } = query;
  const system = await SystemMessagePromptTemplate.fromTemplate(
    `${template.trim()}\n\n${randomSentenceGuidance(sent_count)}`,
  ).format({
    sent_count,
    max_chars,
    topics: 'see the topics array in the user message',
  });
  const prompt = [system, new HumanMessage(JSON.stringify({ topics }))];
  signal.throwIfAborted();
  const llm = createModel({
    ...RANDOM_SENTENCE_CONFIG,
    model,
  }).withStructuredOutput(sentencesSchema);

  const { sentences } = await llm
    .invoke(prompt, { signal })
    .catch((error: unknown) => {
      // The OpenAI SDK can fail while parsing before LangChain's output parser runs.
      if (
        error instanceof SyntaxError ||
        error instanceof $ZodError ||
        error instanceof OutputParserException
      ) {
        return invalidOutput();
      }
      throw error;
    });
  if (
    sentences.length !== query.sent_count ||
    sentences.some(
      (sentence) => sentence.trim() === '' || sentence.length > query.max_chars,
    )
  ) {
    return invalidOutput();
  }

  return sentences;
};
