import { randomUUID } from 'node:crypto';
import type Redis from 'ioredis';
import { logger } from '@/config/logger';
import { throwCustomError } from '@/utils/customError';
import { runWithCancellation } from '@/utils/runWithCancellation';
import { ANALYZER_INIT_COUNTS, ANALYZER_KEY_EXP } from './redisDefaults';
import { ANALYZER_REDIS_SCHEMA } from './redisKeys';

const { FIELDS, KEYS } = ANALYZER_REDIS_SCHEMA;
const { REMAINING } = KEYS;
const { ANALYSIS, RANDOM_SENTENCE, EXPLANATION } = ANALYZER_INIT_COUNTS;
const PERIOD_FIELD = '__quota_period';
const INVALID_QUOTA = -1;
const QUOTA_ARGS = [
  PERIOD_FIELD,
  FIELDS.ANALYSIS,
  FIELDS.RANDOM_SENTENCE,
  FIELDS.EXPLANATION,
  ANALYSIS.TOTAL,
  RANDOM_SENTENCE.TOTAL,
  EXPLANATION.TOTAL,
  ANALYSIS.PER_USER,
  RANDOM_SENTENCE.PER_USER,
  EXPLANATION.PER_USER,
  ANALYSIS.PER_IP,
  RANDOM_SENTENCE.PER_IP,
  EXPLANATION.PER_IP,
  ANALYZER_KEY_EXP,
] as const;

export interface AnalyzerClient {
  ip: string;
  browserId?: string;
}

const quotaKeys = ({ ip, browserId }: AnalyzerClient) => [
  REMAINING.TOTAL,
  browserId ? REMAINING.BROWSER(browserId) : REMAINING.USER(ip),
  REMAINING.IP(ip),
];

const invalidQuotaData = () =>
  throwCustomError('Invalid stored analyzer quota.', 500, 'invalid-quota-data');

const parseQuotaCount = (value: unknown) => {
  const count =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
    return invalidQuotaData();
  }
  return count;
};

const QUOTA_SETUP = `
local total_key, user_key, ip_key = unpack(KEYS)
local period_field, analysis_field, sentence_field, explanation_field,
  analysis_limit, sentence_limit, explanation_limit,
  user_analysis_limit, user_sentence_limit, user_explanation_limit,
  ip_analysis_limit, ip_sentence_limit, ip_explanation_limit,
  ttl, new_period, operation, amount = unpack(ARGV)

local function ensure_total_quota()
  local seconds_per_day = 86400
  local kst_offset = 9 * 3600
  local now = tonumber(redis.call('TIME')[1])
  -- Keep the millisecond timestamp format used by the old scheduler.
  local midnight = (math.floor((now + kst_offset) / seconds_per_day) * seconds_per_day - kst_offset) * 1000
  local period = redis.call('HGET', total_key, period_field)
  local previous_midnight = tonumber(period)
  if not previous_midnight or previous_midnight < midnight then
    period = tostring(midnight)
    redis.call('HSET', total_key, period_field, period, analysis_field, analysis_limit, sentence_field, sentence_limit,
      explanation_field, explanation_limit)
  else
    redis.call('HSETNX', total_key, explanation_field, explanation_limit)
  end
  return period
end

local function ensure_quota(key, analysis, sentences, explanations)
  local period = redis.call('HGET', key, period_field)
  if period then
    return period
  end

  if redis.call('EXISTS', key) == 0 then
    redis.call('HSET', key, period_field, new_period,
      analysis_field, analysis, sentence_field, sentences, explanation_field, explanations)
    redis.call('EXPIRE', key, ttl)
  else
    -- Keys created by the old lookup may have balances and an expiry but no period.
    redis.call('HSET', key, period_field, new_period)
  end
  return new_period
end

local function read_quota(key, analysis, sentences, explanations)
  local counts = redis.call('HMGET', key, analysis_field, sentence_field, explanation_field)
  if not counts[1] and not counts[2] and redis.call('EXISTS', key) == 0 then
    return {analysis, sentences, explanations}
  end
  -- Active keys from before explanations retain their original TTL and balances.
  counts[3] = counts[3] or explanations
  return counts
end
`;

const RESERVE_QUOTA = `${QUOTA_SETUP}
local reservation_key = KEYS[4]
local field = operation
local cost = tonumber(amount)
local reservation = redis.call('GET', reservation_key)

if reservation == 'cancelled' then
  return 0
end
if reservation then
  return 1
end

local function parse_count(value)
  if value and string.match(value, '^%d+$') then
    local count = tonumber(value)
    if count and count <= ${Number.MAX_SAFE_INTEGER} then
      return count
    end
  end
end

local total_period = ensure_total_quota()
local field_index = field == analysis_field and 1 or field == sentence_field and 2 or 3
local total = parse_count(redis.call('HGET', total_key, field))
local ip = parse_count(read_quota(ip_key, ip_analysis_limit, ip_sentence_limit, ip_explanation_limit)[field_index])
local user = parse_count(read_quota(user_key, user_analysis_limit, user_sentence_limit, user_explanation_limit)[field_index])
if not total or not ip or not user then
  return ${INVALID_QUOTA}
end

if total < cost then
  return 0
end

local ip_period = ensure_quota(ip_key, ip_analysis_limit, ip_sentence_limit, ip_explanation_limit)
if ip < cost then
  return 0
end

local user_period = ensure_quota(user_key, user_analysis_limit, user_sentence_limit, user_explanation_limit)
if user < cost then
  return 0
end

redis.call('HSET', total_key, field, total - cost)
redis.call('HSET', user_key, field, user - cost)
redis.call('HSET', ip_key, field, ip - cost)
redis.call('SET', reservation_key, cjson.encode({total_period, user_period, ip_period}), 'EX', ttl)
return 1
`;

const REFUND_QUOTA = `
local reservation_key = KEYS[4]
local field, cost, period_field, ttl = unpack(ARGV)
local reservation = redis.call('GET', reservation_key)
if reservation == 'cancelled' then
  return 0
end

if reservation then
  local periods = cjson.decode(reservation)
  for index = 1, 3 do
    local key = KEYS[index]
    local quota = redis.call('HMGET', key, period_field, field)
    if quota[1] == periods[index] and tonumber(quota[2]) then
      redis.call('HSET', key, field, tonumber(quota[2]) + tonumber(cost))
    end
  end
end
-- A queued or replayed reserve may arrive after the refund.
redis.call('SET', reservation_key, 'cancelled', 'EX', ttl)
`;

const READ_QUOTA = `${QUOTA_SETUP}
ensure_total_quota()
local total = redis.call('HMGET', total_key, analysis_field, sentence_field, explanation_field)

if operation == 'legacy' and total[1] and total[2] then
  ensure_quota(user_key, user_analysis_limit, user_sentence_limit, user_explanation_limit)
end

local user = read_quota(user_key, user_analysis_limit, user_sentence_limit, user_explanation_limit)
local ip = read_quota(ip_key, ip_analysis_limit, ip_sentence_limit, ip_explanation_limit)
return {total[1], total[2], total[3], user[1], user[2], user[3], ip[1], ip[2], ip[3]}
`;

export const createAnalyzerQuota = (redis: Pick<Redis, 'eval'>) => {
  const withAnalyzerQuota = async <Result>(
    client: AnalyzerClient,
    field: (typeof FIELDS)[keyof typeof FIELDS],
    cost: number,
    run: () => Promise<Result>,
    signal?: AbortSignal,
  ): Promise<Result> => {
    signal?.throwIfAborted();
    const id = randomUUID();
    const keys = [...quotaKeys(client), REMAINING.RESERVATION(id)];

    let reserved: unknown;
    try {
      reserved = await runWithCancellation(
        () =>
          redis.eval(
            RESERVE_QUOTA,
            keys.length,
            ...keys,
            ...QUOTA_ARGS,
            id,
            field,
            cost,
          ),
        signal,
      );

      if (reserved === 1) {
        return await runWithCancellation(run, signal);
      }
    } catch (error) {
      // A lost Redis reply can leave a reservation even if the client saw an error.
      try {
        await redis.eval(
          REFUND_QUOTA,
          keys.length,
          ...keys,
          field,
          cost,
          PERIOD_FIELD,
          ANALYZER_KEY_EXP,
        );
      } catch {
        logger.error('Failed to refund analyzer quota.');
      }
      throw error;
    }

    if (reserved === INVALID_QUOTA) return invalidQuotaData();
    return throwCustomError('No remaining request count available.', 400);
  };

  const getAnalyzerRemainingCounts = async (client: AnalyzerClient) => {
    const keys = quotaKeys(client);
    const counts = await redis.eval(
      READ_QUOTA,
      keys.length,
      ...keys,
      ...QUOTA_ARGS,
      randomUUID(),
      client.browserId ? 'browser' : 'legacy',
    );
    if (!Array.isArray(counts) || counts.length !== 9)
      return invalidQuotaData();

    const [
      totalAnalysis,
      totalSentences,
      totalExplanations,
      userAnalysis,
      userSentences,
      userExplanations,
      ipAnalysis,
      ipSentences,
      ipExplanations,
    ] = counts.map(parseQuotaCount);
    return {
      analysis: Math.min(totalAnalysis, userAnalysis, ipAnalysis),
      explanation: Math.min(
        totalExplanations,
        userExplanations,
        ipExplanations,
      ),
      random_sentence: Math.min(totalSentences, userSentences, ipSentences),
    };
  };

  return { withAnalyzerQuota, getAnalyzerRemainingCounts };
};
