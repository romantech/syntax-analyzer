import { randomUUID } from 'node:crypto';
import type Redis from 'ioredis';
import { logger } from '@/config/logger';
import { throwCustomError } from '@/utils/customError';
import { runWithCancellation } from '@/utils/runWithCancellation';
import {
  ANALYZER_INIT_COUNTS,
  ANALYZER_KEY_EXP,
  STATISTICS_BONUS,
} from './redisDefaults';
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
  sharing?: boolean;
}

const bonusFor = (client: AnalyzerClient) =>
  client.browserId && client.sharing ? STATISTICS_BONUS : 0;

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
  ttl, bonus, new_period, operation, amount = unpack(ARGV)
bonus = tonumber(bonus)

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

local function parse_count(value)
  if value and string.match(value, '^%d+$') then
    local count = tonumber(value)
    if count and count <= ${Number.MAX_SAFE_INTEGER} then
      return count
    end
  end
end

local function extra_limit(key, field)
  if key == user_key or field == sentence_field then return bonus end
  return 0
end

local function read_quota(key, analysis, sentences, explanations)
  local counts = redis.call('HMGET', key, analysis_field, sentence_field, explanation_field)
  if not counts[1] and not counts[2] and redis.call('EXISTS', key) == 0 then
    counts = {analysis, sentences, explanations}
  end
  -- Active keys from before explanations retain their original TTL and balances.
  counts[3] = counts[3] or explanations
  for i, field in ipairs({analysis_field, sentence_field, explanation_field}) do
    local base = parse_count(counts[i])
    if not base then return nil end
    local extra = extra_limit(key, field)
    if extra > 0 then
      local spent = parse_count(redis.call('HGET', key, 'extra:' .. field) or '0')
      if not spent or spent > extra then return nil end
      extra = extra - spent
    end
    counts[i] = base + extra
  end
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

local total_period = ensure_total_quota()
local field_index = field == analysis_field and 1 or field == sentence_field and 2 or 3
local total = parse_count(redis.call('HGET', total_key, field))
local ip = read_quota(ip_key, ip_analysis_limit, ip_sentence_limit, ip_explanation_limit)
local user = read_quota(user_key, user_analysis_limit, user_sentence_limit, user_explanation_limit)
if not total or not ip or not user then
  return ${INVALID_QUOTA}
end

if total < cost then
  return 0
end

local ip_period = ensure_quota(ip_key, ip_analysis_limit, ip_sentence_limit, ip_explanation_limit)
if ip[field_index] < cost then
  return 0
end

local user_period = ensure_quota(user_key, user_analysis_limit, user_sentence_limit, user_explanation_limit)
if user[field_index] < cost then
  return 0
end

-- Keep base balances readable by older servers and share the original expiry.
local function debit(key, available)
  local balance = available - extra_limit(key, field) - cost
  redis.call('HSET', key, field, math.max(0, balance))
  if balance < 0 then redis.call('HSET', key, 'extra:' .. field, -balance) end
end
redis.call('HSET', total_key, field, total - cost)
debit(user_key, user[field_index])
debit(ip_key, ip[field_index])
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
      -- Refund overflow first even when requests finish out of order.
      local spent = tonumber(redis.call('HGET', key, 'extra:' .. field)) or 0
      local balance = tonumber(quota[2]) + tonumber(cost) - spent
      if spent > 0 then redis.call('HSET', key, 'extra:' .. field, math.max(0, -balance)) end
      redis.call('HSET', key, field, math.max(0, balance))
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

local function remaining()
  local user = read_quota(user_key, user_analysis_limit, user_sentence_limit, user_explanation_limit)
  local ip = read_quota(ip_key, ip_analysis_limit, ip_sentence_limit, ip_explanation_limit)
  if not user or not ip then return nil end
  local counts = {}
  for i = 1, 3 do
    local shared = parse_count(total[i])
    if not shared then return nil end
    counts[i] = math.min(shared, user[i], ip[i])
  end
  return counts
end

local current = remaining()
if not current then return ${INVALID_QUOTA} end
local expanded = current
if operation == 'browser' and bonus == 0 and math.min(unpack(current)) == 0 then
  -- Compare both tiers in the same snapshot, including previously spent extras.
  bonus = tonumber(amount)
  expanded = remaining() or current
end
return {current[1], current[2], current[3], expanded[1], expanded[2], expanded[3]}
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
            bonusFor(client),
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
    const bonus = bonusFor(client);
    const counts = await redis.eval(
      READ_QUOTA,
      keys.length,
      ...keys,
      ...QUOTA_ARGS,
      bonus,
      randomUUID(),
      client.browserId ? 'browser' : 'legacy',
      STATISTICS_BONUS,
    );
    if (!Array.isArray(counts) || counts.length !== 6)
      return invalidQuotaData();

    const [analysis, random_sentence, explanation, ...expanded] =
      counts.map(parseQuotaCount);
    const current = { analysis, random_sentence, explanation };
    const sharingAvailable = [
      FIELDS.ANALYSIS,
      FIELDS.RANDOM_SENTENCE,
      FIELDS.EXPLANATION,
    ].filter((field, index) => current[field] === 0 && expanded[index] > 0);
    return {
      ...current,
      ...(sharingAvailable.length && { sharingAvailable }),
      ...(bonus > 0 && {
        limits: {
          analysis: ANALYSIS.PER_USER + bonus,
          random_sentence: RANDOM_SENTENCE.PER_USER + bonus,
          explanation: EXPLANATION.PER_USER + bonus,
        },
      }),
    };
  };

  return { withAnalyzerQuota, getAnalyzerRemainingCounts };
};
