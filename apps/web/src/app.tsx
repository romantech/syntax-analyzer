import { useMediaQuery } from '@chakra-ui/react';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { domAnimation, LazyMotion } from 'framer-motion';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { matchPath, useLocation, useOutlet } from 'react-router';

import { AppLayout } from '@/base/components/layout/layout';
import { PageLoading } from '@/base/components/layout/page-loading';
import ErrorComponent from '@/features/misc/pages/error-component';
import { QuotaSharingProvider } from '@/features/syntax-analyzer/components/quota-sharing';
import { stripLanguagePrefix } from '@/i18n/languages';
import { SITE_URLS } from '@/routes/paths';

export const App = () => {
  const { reset } = useQueryErrorResetBoundary();
  const [isTapMode] = useMediaQuery(['(max-width: 61.99em), (pointer: coarse)'], { ssr: false });
  const { pathname } = useLocation();
  const basePath = stripLanguagePrefix(pathname);
  const home = basePath === SITE_URLS.ROOT;
  const edit = !!matchPath(SITE_URLS.EDITOR.EDIT, basePath);
  const outlet = useOutlet(isTapMode);

  return (
    <LazyMotion features={domAnimation}>
      <AppLayout fitViewport={home || (isTapMode && edit)}>
        <ErrorBoundary FallbackComponent={ErrorComponent} onReset={reset} resetKeys={[pathname]}>
          <QuotaSharingProvider>
            <Suspense fallback={<PageLoading />}>{outlet ?? <PageLoading />}</Suspense>
          </QuotaSharingProvider>
        </ErrorBoundary>
      </AppLayout>
    </LazyMotion>
  );
};
