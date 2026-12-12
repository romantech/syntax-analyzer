import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { domAnimation, LazyMotion } from 'framer-motion';
import { Suspense, useRef } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Outlet } from 'react-router';

import { PageLoading } from '@/base/components/layout/page-loading';
import { PreviousNavTab } from '@/base/components/layout/previous-nav-tab';
import ErrorComponent from '@/features/misc/pages/error-component';

export const App = () => {
  const { reset } = useQueryErrorResetBoundary();
  const previousNavTab = useRef<string | null>(null);

  return (
    <LazyMotion features={domAnimation}>
      <ErrorBoundary FallbackComponent={ErrorComponent} onReset={reset}>
        <PreviousNavTab.Provider value={previousNavTab}>
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </PreviousNavTab.Provider>
      </ErrorBoundary>
    </LazyMotion>
  );
};
