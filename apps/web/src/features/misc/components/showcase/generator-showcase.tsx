import { SITE_URLS } from '@/routes/paths';
import { ShowcaseTemplate } from './showcase-template';
import { withShowcase } from './with-showcase';

const GeneratorShowcase = withShowcase(ShowcaseTemplate, (t) => ({
  image: 'generator',
  imageAlt: t('home.generatorImage'),
  example: t('home.generatorExample'),
  title: t('home.generatorTitle'),
  description: t('home.generatorDescription'),
  linkLabel: t('home.generatorLink'),
  linkUrl: SITE_URLS.ANALYZER.GENERATOR,
}));

export default GeneratorShowcase;
