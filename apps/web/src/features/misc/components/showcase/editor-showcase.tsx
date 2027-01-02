import { SITE_URLS } from '@/routes/paths';
import { ShowcaseTemplate } from './showcase-template';
import { withShowcase } from './with-showcase';

const EditorShowcase = withShowcase(ShowcaseTemplate, (t) => ({
  image: 'editor',
  imageAlt: t('home.editorImage'),
  example: t('home.editorExample'),
  title: t('home.editorTitle'),
  description: t('home.editorDescription'),
  linkLabel: t('home.editorLink'),
  linkUrl: SITE_URLS.EDITOR.ROOT,
  imageFirst: false,
}));

export default EditorShowcase;
