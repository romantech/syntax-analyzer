import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { domAnimation, LazyMotion } from 'framer-motion';
import { Suspense, useRef } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Outlet } from 'react-router';

import { Layout, ThreeDotsWave } from '@/base';
import { PreviousNavTab } from '@/base/components/layout/previous-nav-tab';
import ErrorComponent from '@/features/misc/pages/error-component';

const Fallback = () => (
  <Layout h="calc(100vh - 72px)" centerContent justifyContent="center">
    <ThreeDotsWave />
  </Layout>
);

export const App = () => {
  const { reset } = useQueryErrorResetBoundary();
  const previousNavTab = useRef<string | null>(null);

  return (
    <LazyMotion features={domAnimation}>
      <ErrorBoundary FallbackComponent={ErrorComponent} onReset={reset}>
        <Suspense fallback={<Fallback />}>
          <PreviousNavTab.Provider value={previousNavTab}>
            <Outlet />
          </PreviousNavTab.Provider>
        </Suspense>
      </ErrorBoundary>
    </LazyMotion>
  );
};
