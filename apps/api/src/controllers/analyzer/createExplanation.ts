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
import { ANALYZER_REDIS_SCHEMA } from '@/services/redis/redisKeys';
import { throwCustomError } from '@/utils';
import { checkSentenceField } from '@/validators';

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
        ANALYZER_REDIS_SCHEMA.FIELDS.EXPLANATION,
        1,
        () =>
          generateExplanation(
            analyzer.createModel,
            analyzer.models.fast,
            request,
            signal,
          ),
        signal,
      ),
    );
    res.json(result);
  },
];
