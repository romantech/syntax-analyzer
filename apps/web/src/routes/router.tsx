import { lazy } from 'react';
import { createBrowserRouter } from 'react-router';

import { AppLayout, lazyImport } from '@/base';
import ErrorComponent from '@/features/misc/pages/error-component';

import { SITE_URLS } from './paths';

const { App } = lazyImport(() => import('@/app'));

const Home = lazy(() => import('@/features/misc/pages/home'));

const SyntaxAnalyzer = lazy(() => import('@/features/syntax-analyzer/pages/syntax-analyzer'));

const loadEditorPages = () => import('@/features/syntax-editor/pages');
const loadEditor = async () => ({ Component: (await loadEditorPages()).SyntaxEditor });

export const router = createBrowserRouter([
  {
    path: SITE_URLS.ROOT,
    element: <App />,
    HydrateFallback: App,
    errorElement: (
      <AppLayout>
        <ErrorComponent />
      </AppLayout>
    ),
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
        // Track the editor chunk in the router's pending state so the current page can show feedback.
        lazy: async () => ({ Component: (await loadEditorPages()).SyntaxEditorRoot }),
        children: [
          {
            index: true,
            lazy: loadEditor,
          },
          {
            path: SITE_URLS.EDITOR.EDIT,
            lazy: loadEditor,
          },
        ],
      },
    ],
  },
]);
