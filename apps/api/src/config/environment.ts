import { BlockList, isIP } from 'node:net';

const MODEL_ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/;

const parsePort = (raw: string | undefined, fallback?: number, min = 1) => {
  const value = raw?.trim();
  if (!value && fallback !== undefined) return fallback;
  const number = Number(value);
  if (!value || !/^\d+$/.test(value) || number < min || number > 65_535) {
    return Number.NaN;
  }
  return number;
};

export const readRedisOptions = (env: NodeJS.ProcessEnv) => ({
  host: env.REDIS_HOST?.trim() || 'localhost',
  port: parsePort(env.REDIS_PORT, 6379),
  username: env.REDIS_USERNAME || undefined,
  password: env.REDIS_PASSWORD || undefined,
});

export const loadEnvironment = (env: NodeJS.ProcessEnv) => {
  const invalid = new Set<string>();
  const required = (name: string, format?: RegExp) => {
    const value = env[name]?.trim();
    if (!value || (format && !format.test(value))) invalid.add(name);
    return value ?? '';
  };
  const mode = required('NODE_ENV', /^(development|production|test)$/);
  const isProd = mode === 'production';
  const analyzerCookieSecret = env.ANALYZER_COOKIE_SECRET?.trim() || undefined;
  if (analyzerCookieSecret && Buffer.byteLength(analyzerCookieSecret) < 32) {
    invalid.add('ANALYZER_COOKIE_SECRET');
  }

  const cloudflareCIDRs = env.ANALYZER_CLOUDFLARE_CIDRS?.trim();
  const cloudflarePeers = cloudflareCIDRs ? new BlockList() : undefined;
  if (cloudflarePeers && cloudflareCIDRs) {
    for (const cidr of cloudflareCIDRs.split(',')) {
      const [address, bits, extra] = cidr.trim().split('/');
      const version = isIP(address);
      const prefix = Number(bits);
      if (
        !version ||
        extra !== undefined ||
        !/^[1-9]\d*$/.test(bits ?? '') ||
        prefix > (version === 4 ? 32 : 128)
      ) {
        invalid.add('ANALYZER_CLOUDFLARE_CIDRS');
        break;
      }
      cloudflarePeers.addSubnet(
        address,
        prefix,
        version === 4 ? 'ipv4' : 'ipv6',
      );
    }
  }
  const analysisModel = env.MODEL_ANALYSIS_BASIC?.trim() || 'gpt-6-luna';
  if (analysisModel === 'legacy' || !MODEL_ID.test(analysisModel)) {
    invalid.add('MODEL_ANALYSIS_BASIC');
  }
  const port = parsePort(
    env.PORT,
    isProd ? undefined : 3001,
    mode === 'test' ? 0 : 1,
  );
  if (Number.isNaN(port)) invalid.add('PORT');
  const openAIKey = required('OPENAI_API_KEY');
  const redis = readRedisOptions(env);
  if (Number.isNaN(redis.port)) invalid.add('REDIS_PORT');

  const config = {
    isProd,
    isKoyeb: Boolean(env.KOYEB_APP_ID),
    analyzerCookieSecret,
    cloudflarePeers,
    port,
    corsOrigins:
      env.CORS_ORIGIN?.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean) ?? [],
    openAIKey,
    redis,
    models: {
      fast: required('MODEL_FAST', MODEL_ID),
      analysis: analysisModel,
    },
  };

  if (invalid.size) {
    throw new Error(
      `Missing or invalid environment variables: ${[...invalid].join(', ')}`,
    );
  }
  return config;
};

export type Environment = ReturnType<typeof loadEnvironment>;
