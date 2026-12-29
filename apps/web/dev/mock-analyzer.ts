import { setTimeout } from 'node:timers/promises';
import { nanoid } from 'nanoid';
import {
  MAX_ANALYSIS_TOKEN_LENGTH,
  MAX_ANALYSIS_TOKENS,
} from 'syntax-analyzer-shared/analysis-limits.js';
import type { Plugin, PreviewServer, ViteDevServer } from 'vite';
import analyticsPolicy from '../../../api/analytics-policy.js';
import sampleExplanations from '../../api/data/editor-sample-explanations.json' with {
  type: 'json',
};
import editorSamples from '../../api/data/editor-samples.json' with { type: 'json' };

import { generateNumberID } from '../src/base/utils/identifier.ts';
import { tokenJoiner } from '../src/base/utils/string.ts';
import type { Explanation } from '../src/features/syntax-analyzer/api/get-explanation.ts';
import {
  DAILY_ANALYSIS_LIMIT,
  DAILY_SENTENCE_LIMIT,
  DEFAULT_PICKER_COUNT,
  MAX_PICKER_SENTENCE,
  MIN_PICKER_SENTENCE,
} from '../src/features/syntax-analyzer/constants/settings.ts';
import type { TAnalysis } from '../src/features/syntax-editor/types/analysis.ts';
import { isLanguage } from '../src/i18n/languages.ts';

const relativeClauseSample = editorSamples.find(
  ({ id }) => id === '06Y2m64EK_Ti554mgq8An',
) as TAnalysis;

const sampleSentences = [
  tokenJoiner(relativeClauseSample.sentence).trim(),
  'The train arrived just before sunset.',
  'She keeps a notebook beside her bed.',
  'We took the longer path through the woods.',
  'The coffee tasted better than I expected.',
];

export const mockAnalyzer = (scenario = 'success'): Plugin => {
  const configureServer = (server: ViteDevServer | PreviewServer) => {
    const balances = {
      explanation: scenario === 'exhausted' ? 0 : 10,
      analysis: scenario === 'exhausted' ? 0 : DAILY_ANALYSIS_LIMIT,
      random_sentence: scenario === 'exhausted' ? 0 : DAILY_SENTENCE_LIMIT,
    };

    server.middlewares.use(async (request, response, next) => {
      const url = URL.parse(request.url ?? '/', 'http://localhost');
      const route = `${request.method} ${url?.pathname}`;
      const send = (status: number, body: unknown) => {
        response.writeHead(status, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        response.end(JSON.stringify(body));
      };
      if (route === 'GET /api/analytics-policy') {
        return send(200, await analyticsPolicy.fetch().json());
      }
      if (route === 'GET /api/mock-posthog/array/phc_mock/config') {
        return send(200, { sessionRecording: { endpoint: '/s/' } });
      }
      if (route === 'POST /api/mock-posthog/s/') {
        request.resume();
        return send(200, { status: 1 });
      }
      if (route === 'POST /api/mock-analytics') {
        request.resume();
        response.writeHead(204).end();
        return;
      }
      if (
        !url ||
        ![
          'GET /api/analyzer/remaining-counts',
          'GET /api/analyzer/random-sentences',
          'GET /api/editor/samples',
          'GET /api/editor/sample-explanation',
          'POST /api/analyzer/explanation',
          'POST /api/analyzer',
        ].includes(route)
      ) {
        return next();
      }

      const fail = (status: number, message: string) => send(status, { status: 'error', message });

      if (scenario === 'slow') await setTimeout(1500);
      const sharing = request.headers['x-analyzer-statistics'] === '1';
      const bonus = sharing && scenario !== 'exhausted' ? 10 : 0;
      const counts = {
        analysis: Math.max(0, balances.analysis + bonus),
        random_sentence: Math.max(0, balances.random_sentence + bonus),
        explanation: Math.max(0, balances.explanation + bonus),
        ...(sharing && { limits: { analysis: 20, random_sentence: 30, explanation: 20 } }),
      };
      if (route === 'GET /api/analyzer/remaining-counts') {
        const sharingAvailable = Object.entries(balances)
          .filter(([, count]) => count <= 0 && count + 10 > 0)
          .map(([feature]) => feature);
        return send(200, {
          ...counts,
          ...(!sharing &&
            scenario !== 'exhausted' &&
            sharingAvailable.length && { sharingAvailable }),
        });
      }
      if (route === 'GET /api/editor/samples') return send(200, editorSamples);
      if (scenario === 'error') return fail(500, 'Mock API error.');

      if (route === 'GET /api/editor/sample-explanation') {
        const id = url.searchParams.get('id');
        const language = url.searchParams.get('language');
        if (!id || !/^[\w-]{21}$/.test(id) || !language || !isLanguage(language))
          return fail(400, 'Invalid sample explanation request.');
        const sample = editorSamples.find((entry) => entry.id === id);
        const record = sampleExplanations.find(
          (entry) => entry.id === id && entry.language === language,
        );
        if (!record || JSON.stringify(record.sentence) !== JSON.stringify(sample?.sentence))
          return fail(404, 'Sample explanation not found.');
        return send(200, record);
      }

      if (route === 'GET /api/analyzer/random-sentences') {
        const count = Number(url.searchParams.get('sent_count') ?? DEFAULT_PICKER_COUNT);
        if (
          !Number.isInteger(count) ||
          count < MIN_PICKER_SENTENCE ||
          count > MAX_PICKER_SENTENCE
        ) {
          return fail(400, 'Invalid sentence count.');
        }
        if (counts.random_sentence === 0) return fail(400, 'No remaining request count available.');
        balances.random_sentence -= 1;
        return send(200, sampleSentences.slice(0, count));
      }

      let payload: { language?: unknown; model?: unknown; sentence?: unknown };
      try {
        request.setEncoding('utf8');
        let body = '';
        for await (const chunk of request.iterator({ destroyOnReturn: false })) {
          body += chunk;
          if (body.length > 8192) {
            request.resume();
            return fail(413, 'Request body is too large.');
          }
        }
        payload = JSON.parse(body) ?? {};
      } catch {
        return fail(400, 'Invalid JSON body.');
      }

      const { model, sentence, language } = payload;
      if (
        !Array.isArray(sentence) ||
        sentence.length < 2 ||
        sentence.length > MAX_ANALYSIS_TOKENS ||
        !sentence.every(
          (token) =>
            typeof token === 'string' && token.length <= MAX_ANALYSIS_TOKEN_LENGTH && token.trim(),
        )
      ) {
        return fail(400, 'Invalid analysis request.');
      }

      const matchesSample =
        sentence.length === relativeClauseSample.sentence.length &&
        sentence.every((token, index) => token === relativeClauseSample.sentence[index]);
      if (route === 'POST /api/analyzer/explanation') {
        if (typeof language !== 'string' || !isLanguage(language))
          return fail(400, 'Invalid language.');
        if (!counts.explanation) return fail(400, 'No remaining request count available.');
        balances.explanation--;
        if (matchesSample && language === 'ko') {
          const record = sampleExplanations.find(
            (entry) => entry.id === relativeClauseSample.id && entry.language === language,
          );
          if (record) return send(200, record.explanation);
        }
        return send(200, {
          translation: `[Mock · ${language}] ${tokenJoiner(sentence)}`,
          words: [],
          expressions: [],
          grammar: [],
        } satisfies Explanation);
      }
      if (typeof model !== 'string' || !['fast-ft', 'primary', 'primary-ft'].includes(model))
        return fail(400, 'Invalid analysis request.');
      if (counts.analysis === 0) return fail(400, 'No remaining request count available.');
      balances.analysis -= 1;
      const analysis: TAnalysis = {
        id: nanoid(),
        source: 'user',
        createdAt: new Date().toISOString(),
        sentence,
        rootSegment: matchesSample
          ? relativeClauseSample.rootSegment
          : {
              id: generateNumberID(),
              begin: 0,
              end: sentence.length,
              constituents: [],
              children: [],
            },
        isAnalyzedByGPT: true,
      };
      send(200, analysis);
    });
  };

  return { name: 'mock-analyzer', configureServer, configurePreviewServer: configureServer };
};
