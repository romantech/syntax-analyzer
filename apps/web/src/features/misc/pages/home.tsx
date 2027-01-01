import { Stack } from '@chakra-ui/react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

import { Layout, usePrefersReducedMotion } from '@/base';
import {
  AnalyzerShowcase,
  EditorShowcase,
  FaqShowcase,
  GeneratorShowcase,
  HeroShowcase,
} from '@/features/misc/components';
import { registerScrollRoot } from '@/lib/scroll-depth';

const LinkParticles = lazy(() => import('@/base/components/ui/link-particles'));

enum ShowCaseID {
  HERO = 'hero-showcase',
  ANALYZER = 'analyzer-showcase',
  EDITOR = 'editor-showcase',
  GENERATOR = 'generator-showcase',
  FAQ = 'faq-showcase',
}

const showCases = [
  { id: ShowCaseID.HERO, Component: HeroShowcase },
  { id: ShowCaseID.ANALYZER, Component: AnalyzerShowcase },
  { id: ShowCaseID.EDITOR, Component: EditorShowcase },
  { id: ShowCaseID.GENERATOR, Component: GeneratorShowcase },
  { id: ShowCaseID.FAQ, Component: FaqShowcase },
];

export default function Home() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [particlesReady, setParticlesReady] = useState(false);
  const scrollRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => setParticlesReady(true), { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(() => setParticlesReady(true), 0);
    return () => globalThis.clearTimeout(id);
  }, [prefersReducedMotion]);

  useLayoutEffect(() => {
    if (!scrollRootRef.current) return;
    return registerScrollRoot(scrollRootRef.current);
  }, []);

  return (
    <Layout
      ref={scrollRootRef}
      position="relative"
      maxW="full"
      minH={0}
      overflowY="auto"
      scrollSnapType="y mandatory"
      css={{
        '&::-webkit-scrollbar': { display: 'none' },
        scrollbarWidth: 'none',
      }}
    >
      {!prefersReducedMotion && particlesReady && (
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <LinkParticles />
          </Suspense>
        </ErrorBoundary>
      )}
      <Stack h="full" maxW="8xl" mx="auto" gap={0}>
        {showCases.map(({ id, Component }, i) => {
          const nextId = showCases[i + 1]?.id;
          const onScrollDown = nextId
            ? () =>
                document
                  .getElementById(nextId)
                  ?.scrollIntoView({ behavior: prefersReducedMotion ? 'instant' : 'smooth' })
            : undefined;
          return (
            <Component
              key={id}
              id={id}
              position="relative"
              minH="full"
              flexShrink={0}
              pt={{ base: 4, lg: 0 }}
              pb={{ base: 'calc(100px + env(safe-area-inset-bottom, 0px))', lg: 0 }}
              onScrollDown={onScrollDown}
            />
          );
        })}
      </Stack>
    </Layout>
  );
}
