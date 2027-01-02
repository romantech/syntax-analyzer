import { Box, Button, Center, Heading, Icon, Stack, Text } from '@chakra-ui/react';
import { Network, WifiOff } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Trans, useTranslation } from 'react-i18next';

import { usePrefersReducedMotion } from '@/base/hooks';
import LoadingTransition from './loading-transition';

const AnalysisLoadingAnimation = lazy(() => import('./analysis-loading-animation'));

interface AnalysisLoadIndicatorProps {
  isPaused: boolean;
  submittedSentence?: string;
  onCancel?: () => void;
}

export default function AnalysisLoadIndicator({
  isPaused,
  submittedSentence,
  onCancel,
}: AnalysisLoadIndicatorProps) {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();

  if (isPaused) {
    return (
      <Stack
        role="status"
        m="auto"
        px={4}
        align="center"
        textAlign="center"
        textWrap="balance"
        gap={3}
        maxW="32rem"
      >
        <Icon as={WifiOff} boxSize={12} color="fg.muted" aria-hidden />
        <Heading size={{ base: '2xl', lg: '3xl' }}>{t('analyzer.offline')}</Heading>
        <Text fontSize={{ base: 'md', lg: 'lg' }} color="fg.muted">
          {t('analyzer.sendOnReconnect')}
        </Text>
        {submittedSentence && (
          <Text
            lang="en"
            w="full"
            px={3}
            py={2}
            bg="bg.subtle"
            borderWidth={1}
            borderColor="border"
            borderRadius="md"
            fontSize="sm"
            color="fg.muted"
            lineClamp={2}
          >
            {submittedSentence}
          </Text>
        )}
        {onCancel && (
          <Button type="button" variant="outline" minH={11} mt={2} onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        )}
      </Stack>
    );
  }

  return (
    <LoadingTransition
      type="indicator"
      role="status"
      direction={{ base: 'column', lg: 'row' }}
      align="center"
      gap={{ base: 4, lg: 6 }}
      px={4}
      isLoading
      w="max-content"
      maxW="full"
      textAlign={{ base: 'center', lg: 'start' }}
      textWrap={{ mdDown: 'balance' }}
      _portrait={{ pb: { mdDown: 'min(18dvh, 152px)' } }}
    >
      <Box
        w={{ base: 32, md: 40, lg: 48 }}
        maxW={{ mdDown: 'min(100%, 35svh)' }}
        aspectRatio={1}
        flexShrink={0}
        aria-hidden="true"
      >
        {reducedMotion ? (
          <Center
            boxSize="full"
            borderRadius="xl"
            bg="teal.subtle"
            borderWidth={1}
            borderColor="border"
          >
            <Icon as={Network} boxSize={12} color="teal.fg" aria-hidden />
          </Center>
        ) : (
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <AnalysisLoadingAnimation />
            </Suspense>
          </ErrorBoundary>
        )}
      </Box>
      <Stack gap={3} align={{ base: 'center', lg: 'start' }} maxW="32rem">
        <Heading
          fontSize={{ base: '2xl', md: '3xl', lg: '4xl' }}
          lineHeight={1.2}
          fontWeight="bold"
        >
          {t('analyzer.loading')}
        </Heading>
        <Text fontSize={{ base: 'md', lg: 'lg' }}>
          <Trans
            t={t}
            i18nKey="analyzer.loadingTime"
            components={{
              time: <Text as="span" borderRadius="md" bg="teal.subtle" color="teal.fg" px={1} />,
            }}
          />
        </Text>
        {submittedSentence && (
          <Text
            lang="en"
            w="full"
            px={3}
            py={2}
            bg="bg.subtle"
            borderWidth={1}
            borderColor="border"
            borderRadius="md"
            fontSize="sm"
            color="fg.muted"
            lineClamp={2}
          >
            {submittedSentence}
          </Text>
        )}
        {onCancel && (
          <Button type="button" variant="outline" minH={11} mt={1} onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        )}
      </Stack>
    </LoadingTransition>
  );
}
