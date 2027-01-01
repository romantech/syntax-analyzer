import { lazy } from 'react';
import {
  createBrowserRouter,
  type LoaderFunctionArgs,
  Navigate,
  redirect,
  useLocation,
} from 'react-router';

import { AppLayout, lazyImport } from '@/base';
import ErrorComponent from '@/features/misc/pages/error-component';
import {
  isPrefixedLanguage,
  type Language,
  localizePath,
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

function validateLocaleParam({ params, request }: LoaderFunctionArgs) {
  const { locale } = params;
  if (!locale || isPrefixedLanguage(locale)) return null;

  const lower = locale.toLowerCase();
  if (lower === 'ko' || lower === 'zh-hans') {
    const url = new URL(request.url);
    const canonicalLanguage: Language = lower === 'ko' ? 'ko' : 'zh-Hans';
    return redirect(
      `${localizePath(stripLanguagePrefix(url.pathname), canonicalLanguage)}${url.search}${url.hash}`,
    );
  }

  throw new Response('Not Found', { status: 404, statusText: 'Not Found' });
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
      {
        path: 'ko/*',
        element: <CanonicalLocaleRedirect language="ko" />,
      },
      {
        path: 'zh-hans/*',
        caseSensitive: true,
        element: <CanonicalLocaleRedirect language="zh-Hans" />,
      },
      {
        path: ':locale?',
        loader: validateLocaleParam,
        children: [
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
        ],
      },
    ],
  },
]);
