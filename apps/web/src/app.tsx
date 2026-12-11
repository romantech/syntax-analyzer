import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { domAnimation, LazyMotion } from 'framer-motion';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Outlet } from 'react-router';

import { Layout, ThreeDotsWave } from '@/base';
import ErrorComponent from '@/features/misc/pages/error-component';

const Fallback = () => (
  <Layout h="calc(100vh - 72px)" centerContent justifyContent="center">
    <ThreeDotsWave />
  </Layout>
);

export const App = () => {
  const { reset } = useQueryErrorResetBoundary();

  return (
    <LazyMotion features={domAnimation}>
      <ErrorBoundary FallbackComponent={ErrorComponent} onReset={reset}>
        <Suspense fallback={<Fallback />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </LazyMotion>
  );
};
