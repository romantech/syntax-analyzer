import type { Application } from 'express';
import type Redis from 'ioredis';
import { ignoreFavicon } from '@/middlewares';
import { robotsRouter } from '@/routes/robots';
import { analyzerRouter } from './analyzer';
import { createEditorSamplesHandler } from './editorSamples';
import { createReadinessHandler, healthRouter } from './health';

export const setupRoutes = (
  app: Application,
  redis: Pick<Redis, 'hgetall' | 'ping' | 'status'>,
) => {
  app.use(ignoreFavicon);
  app.use(robotsRouter);
  app.use('/', healthRouter);
  app.get('/ready', createReadinessHandler(redis));
  app.get('/editor/samples', createEditorSamplesHandler(redis));
  app.use('/analyzer', analyzerRouter);
};
