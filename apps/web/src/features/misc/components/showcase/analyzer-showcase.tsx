import { SITE_URLS } from '@/routes/paths';
import { ShowcaseTemplate } from './showcase-template';
import { withShowcase } from './with-showcase';

const AnalyzerShowcase = withShowcase(ShowcaseTemplate, (t) => ({
  image: 'analysis',
  imageAlt: t('home.analyzerImage'),
  example: t('home.analyzerExample'),
  title: t('home.analyzerTitle'),
  description: t('home.analyzerDescription'),
  linkLabel: t('home.analyzerLink'),
  linkUrl: SITE_URLS.ANALYZER.ROOT,
}));

export default AnalyzerShowcase;
