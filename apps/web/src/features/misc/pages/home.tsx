import { Stack } from '@chakra-ui/react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useLocation } from 'react-router';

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

// Keep only the most recent home entry. A fresh visit gets a new router key.
let lastVisit: { key: string; scrollTop: number; sectionId?: string } | undefined;

export default function Home() {
  const { key } = useLocation();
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
    const root = scrollRootRef.current;
    if (!root) return;
    if (lastVisit?.key === key) {
      root.scrollTop = lastVisit.scrollTop;
      if (lastVisit.sectionId) {
        document
          .getElementById(lastVisit.sectionId)
          ?.querySelector('a')
          ?.focus({ preventScroll: true });
      }
    }
    const unregister = registerScrollRoot(root);
    return () => {
      const link = root.querySelector('section:not(#faq-showcase) a:focus');
      lastVisit = { key, scrollTop: root.scrollTop, sectionId: link?.closest('section')?.id };
      unregister();
    };
  }, [key]);

  return (
    <Layout
      ref={scrollRootRef}
      position="relative"
      maxW="full"
      px="min(1rem, 5vw)"
      minH={0}
      overflowY="auto"
      scrollSnapType={prefersReducedMotion ? 'none' : 'y proximity'}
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
          return (
            <Component
              key={id}
              id={id}
              position="relative"
              minH="full"
              flexShrink={0}
              pt={6}
              pb={
                nextId
                  ? 'calc(44px + 3rem + env(safe-area-inset-bottom, 0px))'
                  : 'env(safe-area-inset-bottom, 0px)'
              }
              {...(nextId && { nextId })}
            />
          );
        })}
      </Stack>
    </Layout>
  );
}
