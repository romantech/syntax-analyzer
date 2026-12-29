import type { Application } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type Redis from 'ioredis';
import { ignoreFavicon } from '@/middlewares';
import { robotsRouter } from '@/routes/robots';
import { throwCustomError } from '@/utils/customError';
import { getTrustedClientIp } from '@/utils/getTrustedClientIp';
import { analyzerRouter } from './analyzer';
import {
  createEditorSamplesHandler,
  createSampleExplanationHandler,
} from './editorSamples';
import { createReadinessHandler, healthRouter } from './health';

export const setupRoutes = (
  app: Application,
  redis: Pick<Redis, 'hget' | 'hgetall' | 'ping' | 'status'>,
) => {
  app.use(ignoreFavicon);
  app.use(robotsRouter);
  app.use('/', healthRouter);
  app.get('/ready', createReadinessHandler(redis));
  const sampleLimit = () =>
    rateLimit({
      windowMs: 60_000,
      limit: 60,
      keyGenerator: (req) => ipKeyGenerator(getTrustedClientIp(req)),
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) => {
        res.set('Cache-Control', 'no-store');
        throwCustomError('Too many sample requests.', 429);
      },
    });
  app.get('/editor/samples', sampleLimit(), createEditorSamplesHandler(redis));
  app.get(
    '/editor/sample-explanation',
    sampleLimit(),
    createSampleExplanationHandler(redis),
  );
  app.use('/analyzer', analyzerRouter);
};
