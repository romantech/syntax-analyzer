import type Redis from 'ioredis';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { throwCustomError } from '@/utils/customError';
import { ANALYZER_REDIS_SCHEMA, type AnalyzerFields } from './redisKeys';

const { KEYS, FIELDS } = ANALYZER_REDIS_SCHEMA;
const MODEL_ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/;

export const parseModelId = (field: AnalyzerFields, raw: string | null) => {
  const model = raw?.trim();
  if (!model || !MODEL_ID.test(model)) return null;
  if (field === FIELDS.ANALYSIS && model === 'legacy') return null;
  return model;
};

export const readAnalyzerModel = async (
  redis: Pick<Redis, 'hget'>,
  field: AnalyzerFields,
) => {
  const value = await redis.hget(KEYS.MODEL, field);
  return (
    parseModelId(field, value) ??
    throwCustomError(ERROR_MESSAGES.RETRIEVE_FAILED(`${field} model`), 500)
  );
};
