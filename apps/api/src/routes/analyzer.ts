import { Router } from 'express';
import { analyzerController } from '@/controllers';

export enum AnalyzerRoute {
  ANALYSIS = '/',
  EXPLANATION = '/explanation',
  RANDOM_SENTENCES = '/random-sentences',
  REMAINING_COUNTS = '/remaining-counts',
}

const analyzerRouter = Router();

/** 구문 분석 데이터 생성 */
analyzerRouter.post(
  AnalyzerRoute.ANALYSIS,
  ...analyzerController.createAnalysis,
);

analyzerRouter.post(
  AnalyzerRoute.EXPLANATION,
  ...analyzerController.createExplanation,
);

/** 잔여 요청 횟수 */
analyzerRouter.get(
  AnalyzerRoute.REMAINING_COUNTS,
  analyzerController.getRemainingCounts,
);

/** Express의 GET 핸들러가 HEAD를 처리하기 전에 응답한다. */
analyzerRouter.head(AnalyzerRoute.RANDOM_SENTENCES, (_req, res) => {
  res.set('Cache-Control', 'private, no-store').status(200).end();
});

/** 랜덤 영어 문장 생성 */
analyzerRouter.get(
  AnalyzerRoute.RANDOM_SENTENCES,
  ...analyzerController.getRandomSentences,
);

export { analyzerRouter };
