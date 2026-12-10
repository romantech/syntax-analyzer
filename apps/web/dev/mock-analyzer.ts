import { setTimeout } from 'node:timers/promises';
import { nanoid } from 'nanoid';
import {
  MAX_ANALYSIS_TOKEN_LENGTH,
  MAX_ANALYSIS_TOKENS,
} from 'syntax-analyzer-shared/analysis-limits.js';
import type { Plugin } from 'vite';
import editorSamples from '../../api/data/editor-samples.json' with { type: 'json' };

import { generateNumberID } from '../src/base/utils/identifier.ts';
import { tokenJoiner } from '../src/base/utils/string.ts';
import {
  DAILY_ANALYSIS_LIMIT,
  DAILY_SENTENCE_LIMIT,
  DEFAULT_PICKER_COUNT,
  MAX_PICKER_SENTENCE,
  MIN_PICKER_SENTENCE,
} from '../src/features/syntax-analyzer/constants/settings.ts';
import type { TAnalysis } from '../src/features/syntax-editor/types/analysis.ts';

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

export const mockAnalyzer = (scenario = 'success'): Plugin => ({
  name: 'mock-analyzer',
  configureServer(server) {
    const counts = {
      analysis: scenario === 'exhausted' ? 0 : DAILY_ANALYSIS_LIMIT,
      random_sentence: scenario === 'exhausted' ? 0 : DAILY_SENTENCE_LIMIT,
    };

    server.middlewares.use(async (request, response, next) => {
      const url = URL.parse(request.url ?? '/', 'http://localhost');
      const route = `${request.method} ${url?.pathname}`;
      if (
        !url ||
        ![
          'GET /api/analyzer/remaining-counts',
          'GET /api/analyzer/random-sentences',
          'GET /api/editor/samples',
          'POST /api/analyzer',
        ].includes(route)
      ) {
        return next();
      }

      const send = (status: number, body: unknown) => {
        response.writeHead(status, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        response.end(JSON.stringify(body));
      };
      const fail = (status: number, message: string) => send(status, { status: 'error', message });

      if (scenario === 'slow') await setTimeout(1500);
      if (route === 'GET /api/analyzer/remaining-counts') return send(200, counts);
      if (route === 'GET /api/editor/samples') return send(200, editorSamples);
      if (scenario === 'error') return fail(500, 'Mock API error.');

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
        counts.random_sentence -= 1;
        return send(200, sampleSentences.slice(0, count));
      }

      let payload: { model?: unknown; sentence?: unknown };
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

      const { model, sentence } = payload;
      if (
        typeof model !== 'string' ||
        !['fast-ft', 'primary', 'primary-ft'].includes(model) ||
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

      if (counts.analysis === 0) return fail(400, 'No remaining request count available.');
      counts.analysis -= 1;

      const matchesSample =
        sentence.length === relativeClauseSample.sentence.length &&
        sentence.every((token, index) => token === relativeClauseSample.sentence[index]);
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
  },
});
