import { Stack } from '@chakra-ui/react';
import { useLayoutEffect, useRef } from 'react';

import { Layout, usePrefersReducedMotion } from '@/base';
import LinkParticles from '@/base/components/ui/link-particles';
import {
  AnalyzerShowcase,
  EditorShowcase,
  FaqShowcase,
  GeneratorShowcase,
  HeroShowcase,
} from '@/features/misc/components';
import { registerScrollRoot } from '@/lib/scroll-depth';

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
  const scrollRootRef = useRef<HTMLDivElement>(null);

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
      <LinkParticles />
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
