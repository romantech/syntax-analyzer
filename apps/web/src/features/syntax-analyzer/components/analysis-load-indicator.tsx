import { Box, Heading, Stack, type StackProps, Text } from '@chakra-ui/react';
import { lazy, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Trans, useTranslation } from 'react-i18next';

import LoadingTransition from './loading-transition';

const AnalysisLoadingAnimation = lazy(() => import('./analysis-loading-animation'));

interface AnalysisLoadingIndicatorProps extends StackProps {
  play: boolean;
}

export default function AnalysisLoadIndicator({
  play,
  ...stackProps
}: AnalysisLoadingIndicatorProps) {
  const { t } = useTranslation();

  return (
    <LoadingTransition
      type="indicator"
      role="status"
      direction={{ base: 'column', lg: 'row' }}
      align="center"
      gap={{ base: 0, md: 2 }}
      isLoading={play}
      w="max-content"
      maxW="calc(100% - 32px)"
      textAlign={{ base: 'center', lg: 'start' }}
      textWrap={{ mdDown: 'balance' }}
      pointerEvents="none"
      css={{ mdDown: { '@media (orientation: portrait)': { mt: -6 } } }}
      {...stackProps}
    >
      {/* The animation has transparent padding below the artwork. */}
      <Box
        w={{ base: 64, md: 32, lg: 350 }}
        maxW={{ mdDown: 'min(100%, 45svh)' }}
        mb={{ mdDown: -8 }}
        aspectRatio={1}
        _light={{ filter: 'grayscale(1) invert(1)' }}
        aria-hidden="true"
      >
        {play && (
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <AnalysisLoadingAnimation />
            </Suspense>
          </ErrorBoundary>
        )}
      </Box>
      <Stack
        gap={{ base: 2, lg: 5 }}
        css={{ mdDown: { '@media (orientation: portrait)': { position: 'relative', top: -5 } } }}
      >
        <Heading
          fontSize={{ base: '4xl', md: '3xl', lg: '6xl' }}
          lineHeight={{ base: 1.2, lg: 1 }}
          fontWeight="bold"
        >
          {t('analyzer.loading')}
        </Heading>
        <Text fontSize={{ base: 'xl', md: 'md', lg: '2xl' }}>
          <Trans
            t={t}
            i18nKey="analyzer.loadingTime"
            components={{
              time: <Text as="span" borderRadius="md" bg="teal.subtle" color="teal.fg" px={1} />,
            }}
          />
        </Text>
      </Stack>
    </LoadingTransition>
  );
}
