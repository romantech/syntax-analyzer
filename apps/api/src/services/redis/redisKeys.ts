enum Namespace {
  ANALYZER = 'analyzer',
}

export enum AnalyzerFields {
  ANALYSIS = 'analysis',
  EXPLANATION = 'explanation',
  RANDOM_SENTENCE = 'random_sentence',
}

const ANALYZER_KEYS = {
  REMAINING: {
    TOTAL: `${Namespace.ANALYZER}:remaining:total`,
    USER: (ip: string) => {
      return `${Namespace.ANALYZER}:remaining:user:${ip}` as const;
    },
    BROWSER: (id: string) => `${Namespace.ANALYZER}:remaining:browser:${id}`,
    IP: (ip: string) => `${Namespace.ANALYZER}:remaining:ip:${ip}`,
    RESERVATION: (id: string) => {
      return `${Namespace.ANALYZER}:remaining:reservation:${id}` as const;
    },
  },
  MODEL: `${Namespace.ANALYZER}:model`,
  PROMPT: `${Namespace.ANALYZER}:prompt`,
} as const;

export const ANALYZER_REDIS_SCHEMA = {
  KEYS: ANALYZER_KEYS,
  FIELDS: AnalyzerFields,
  PROMPT_FIELDS: {
    STRUCTURED_ANALYSIS: 'analysis_structured',
    STRUCTURED_ANALYSIS_RETRY: 'analysis_structured_retry',
  },
} as const;
