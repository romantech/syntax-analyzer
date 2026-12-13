import type { RequestHandler } from 'express';
import { body } from 'express-validator';
import { ERROR_MESSAGES } from '@/constants';
import { handleValidationErrors } from '@/middlewares/handleValidationErrors';
import { identifyAnalyzerClient } from '@/middlewares/identifyAnalyzerClient';
import {
  type ExplanationRequest,
  explanationLanguages,
  generateExplanation,
} from '@/services/openAI/explanation';
import { readAnalyzerModel } from '@/services/redis/analyzerModel';
import { ANALYZER_REDIS_SCHEMA } from '@/services/redis/redisKeys';
import { throwCustomError } from '@/utils';
import { checkSentenceField } from '@/validators';

const { KEYS, FIELDS } = ANALYZER_REDIS_SCHEMA;

export const createExplanation: RequestHandler[] = [
  checkSentenceField,
  body('language').isString().isIn(explanationLanguages),
  handleValidationErrors,
  identifyAnalyzerClient,
  async (req, res) => {
    const client =
      req.analyzerClient ??
      throwCustomError(ERROR_MESSAGES.IP_UNIDENTIFIABLE, 400);
    const { analyzer, analyzerQuota, analyzerRequests } = req.app.locals;
    const request = req.body as ExplanationRequest;
    const result = await analyzerRequests.run(res, (signal) =>
      analyzerQuota.withAnalyzerQuota(
        client,
        FIELDS.EXPLANATION,
        1,
        async () => {
          const [model, prompt] = await Promise.all([
            readAnalyzerModel(analyzer.redis, FIELDS.EXPLANATION),
            analyzer.redis.hget(KEYS.PROMPT, FIELDS.EXPLANATION),
          ]);
          signal.throwIfAborted();
          if (!prompt?.trim()) {
            return throwCustomError(
              ERROR_MESSAGES.RETRIEVE_FAILED('explanation prompt'),
              500,
            );
          }
          return generateExplanation(
            analyzer.createModel,
            model,
            request,
            prompt,
            signal,
          );
        },
        signal,
      ),
    );
    res.json(result);
  },
];
