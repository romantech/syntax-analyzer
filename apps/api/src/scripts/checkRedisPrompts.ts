import Redis from 'ioredis';
import { readRedisOptions } from '@/config/environment';
import { ANALYZER_REDIS_SCHEMA } from '@/services/redis/redisKeys';

const { KEYS, FIELDS, PROMPT_FIELDS } = ANALYZER_REDIS_SCHEMA;
const requiredFields = [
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
    const values = await redis.hmget(KEYS.PROMPT, ...requiredFields);
    const invalidFields = requiredFields.filter(
      (_, index) => !values[index]?.trim(),
    );
    if (invalidFields.length) {
      console.error(
        `${KEYS.PROMPT} missing or blank fields: ${invalidFields.join(', ')}`,
      );
      process.exitCode = 1;
      return;
    }
    console.log(`${KEYS.PROMPT}: all required fields are set.`);
  } catch {
    console.error(
      `Could not read ${KEYS.PROMPT} from Redis. Check the connection, permissions, and key type.`,
    );
    process.exitCode = 1;
  } finally {
    redis.disconnect();
  }
};

void checkRedisPrompts();
