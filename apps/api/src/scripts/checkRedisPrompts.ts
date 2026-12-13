import Redis from 'ioredis';
import { readRedisOptions } from '@/config/environment';
import { parseModelId } from '@/services/redis/analyzerModel';
import { ANALYZER_REDIS_SCHEMA } from '@/services/redis/redisKeys';

const { KEYS, FIELDS, PROMPT_FIELDS } = ANALYZER_REDIS_SCHEMA;
const modelFields = Object.values(FIELDS);
const promptFields = [
  PROMPT_FIELDS.STRUCTURED_ANALYSIS,
  PROMPT_FIELDS.STRUCTURED_ANALYSIS_RETRY,
  FIELDS.RANDOM_SENTENCE,
  FIELDS.EXPLANATION,
];

const checkRedisPrompts = async () => {
  const options = readRedisOptions(process.env);
  if (Number.isNaN(options.port)) {
    console.error('Invalid REDIS_PORT.');
    process.exitCode = 1;
    return;
  }

  const redis = new Redis({
    ...options,
    protocol: 2,
    lazyConnect: true,
    enableReadyCheck: false,
    disableClientInfo: true,
    commandTimeout: 5_000,
    retryStrategy: () => null,
  });
  // Report only the sanitized command failure below.
  redis.on('error', () => {});

  try {
    const [prompts, models] = await Promise.all([
      redis.hmget(KEYS.PROMPT, ...promptFields),
      redis.hmget(KEYS.MODEL, ...modelFields),
    ]);
    const invalidPrompts = promptFields.filter((_, i) => !prompts[i]?.trim());
    const invalidModels = modelFields.filter(
      (field, i) => !parseModelId(field, models[i]),
    );
    if (invalidPrompts.length) {
      console.error(
        `${KEYS.PROMPT} missing or blank fields: ${invalidPrompts.join(', ')}`,
      );
    }
    if (invalidModels.length) {
      console.error(
        `${KEYS.MODEL} missing or invalid fields: ${invalidModels.join(', ')}`,
      );
    }
    if (invalidPrompts.length || invalidModels.length) {
      process.exitCode = 1;
      return;
    }
    console.log(
      `${KEYS.PROMPT} and ${KEYS.MODEL}: all required fields are valid.`,
    );
  } catch {
    console.error(
      `Could not read ${KEYS.PROMPT} or ${KEYS.MODEL} from Redis. Check the connection, permissions, and key type.`,
    );
    process.exitCode = 1;
  } finally {
    redis.disconnect();
  }
};

void checkRedisPrompts();
