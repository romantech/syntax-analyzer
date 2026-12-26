import { Box, Heading, Icon, Stack, Text } from '@chakra-ui/react';
import { WifiOff } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Trans, useTranslation } from 'react-i18next';

import LoadingTransition from './loading-transition';

const AnalysisLoadingAnimation = lazy(() => import('./analysis-loading-animation'));

export default function AnalysisLoadIndicator({ isPaused }: { isPaused: boolean }) {
  const { t } = useTranslation();

  if (isPaused) {
    return (
      <Stack role="status" m="auto" align="center" textAlign="center" textWrap="balance" gap={3}>
        <Icon as={WifiOff} boxSize={12} color="fg.muted" aria-hidden />
        <Heading size={{ base: '2xl', lg: '4xl' }}>{t('analyzer.offline')}</Heading>
        <Text fontSize={{ base: 'lg', lg: 'xl' }}>{t('analyzer.sendOnReconnect')}</Text>
      </Stack>
    );
  }

  return (
    <LoadingTransition
      type="indicator"
      role="status"
      direction={{ base: 'column', lg: 'row' }}
      align="center"
      gap={{ base: 0, md: 2 }}
      isLoading
      w="max-content"
      maxW="full"
      textAlign={{ base: 'center', lg: 'start' }}
      textWrap={{ mdDown: 'balance' }}
      pointerEvents="none"
      _portrait={{ pb: { mdDown: 'min(18dvh, 152px)' } }}
    >
      {/* The animation has transparent padding below the artwork. */}
      <Box
        w={{ base: 64, md: 32, lg: 350 }}
        maxW={{ mdDown: 'min(100%, 45svh)' }}
        mb={{ mdDown: -8 }}
        _portrait={{ mb: { mdDown: -16 } }}
        aspectRatio={1}
        _light={{ filter: 'grayscale(1) invert(1)' }}
        aria-hidden="true"
      >
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <AnalysisLoadingAnimation />
          </Suspense>
        </ErrorBoundary>
      </Box>
      <Stack gap={{ base: 2, lg: 5 }}>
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
