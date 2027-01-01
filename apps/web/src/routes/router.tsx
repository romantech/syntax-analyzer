import { lazy } from 'react';
import { createBrowserRouter, Navigate, type RouteObject, useLocation } from 'react-router';

import { AppLayout, lazyImport } from '@/base';
import ErrorComponent from '@/features/misc/pages/error-component';
import {
  type Language,
  localizePath,
  PREFIXED_LANGUAGES,
  stripLanguagePrefix,
} from '@/i18n/languages';

import { SITE_URLS } from './paths';

const { App } = lazyImport(() => import('@/app'));

const Home = lazy(() => import('@/features/misc/pages/home'));

const SyntaxAnalyzer = lazy(() => import('@/features/syntax-analyzer/pages/syntax-analyzer'));

const loadEditorPages = () => import('@/features/syntax-editor/pages');
const loadEditor = async () => ({ Component: (await loadEditorPages()).SyntaxEditor });

function CanonicalLocaleRedirect({ language }: { language: Language }) {
  const { pathname, search, hash } = useLocation();
  const target = `${localizePath(stripLanguagePrefix(pathname), language)}${search}${hash}`;
  return <Navigate to={target} replace />;
}

function createLocaleChildren(): RouteObject[] {
  return [
    {
      index: true,
      element: <Home />,
    },
    {
      path: 'analyzer',
      element: <SyntaxAnalyzer />,
    },
    {
      path: 'editor',
      // Track the editor chunk in the router's pending state so the current page can show feedback.
      lazy: async () => ({ Component: (await loadEditorPages()).SyntaxEditorRoot }),
      children: [
        {
          index: true,
          lazy: loadEditor,
        },
        {
          path: ':source/:entry',
          lazy: loadEditor,
        },
      ],
    },
  ];
}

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
      ...createLocaleChildren(),
      ...PREFIXED_LANGUAGES.map((language) => ({
        path: language,
        children: createLocaleChildren(),
      })),
      {
        path: 'ko',
        element: <CanonicalLocaleRedirect language="ko" />,
      },
      {
        path: 'ko/*',
        element: <CanonicalLocaleRedirect language="ko" />,
      },
      {
        path: 'zh-hans',
        element: <CanonicalLocaleRedirect language="zh-Hans" />,
      },
      {
        path: 'zh-hans/*',
        element: <CanonicalLocaleRedirect language="zh-Hans" />,
      },
    ],
  },
]);
