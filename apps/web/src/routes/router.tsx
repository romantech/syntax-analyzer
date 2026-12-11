import { lazy } from 'react';
import { createBrowserRouter } from 'react-router';

import { lazyImport } from '@/base';
import ErrorComponent from '@/features/misc/pages/error-component';

import { SITE_URLS } from './paths';

const { App } = lazyImport(() => import('@/app'));

const Home = lazy(() => import('@/features/misc/pages/home'));

const SyntaxAnalyzer = lazy(() => import('@/features/syntax-analyzer/pages/syntax-analyzer'));

const { SyntaxEditor, SyntaxEditorRoot } = lazyImport(
  () => import('@/features/syntax-editor/pages'),
);

export const router = createBrowserRouter([
  {
    path: SITE_URLS.ROOT,
    element: <App />,
    errorElement: <ErrorComponent />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: SITE_URLS.ANALYZER.ROOT,
        element: <SyntaxAnalyzer />,
      },
      {
        path: SITE_URLS.EDITOR.ROOT,
        element: <SyntaxEditorRoot />,
        children: [
          {
            index: true,
            element: <SyntaxEditor />,
          },
          {
            path: SITE_URLS.EDITOR.EDIT,
            element: <SyntaxEditor />,
          },
        ],
      },
    ],
  },
]);
