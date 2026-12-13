import { Button, HStack, Spinner, Stack } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

const statusLabels = {
  loading: 'editor.loadingSamples',
  error: 'editor.sampleLoadError',
  empty: 'editor.noSamples',
  missing: 'editor.sampleNotFound',
} as const;

export default function SampleStatus({
  state,
  onRetry,
}: {
  state: keyof typeof statusLabels;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Stack align="start" px={2} py={3} gap={2}>
      <HStack
        as="p"
        role={state === 'error' ? 'alert' : 'status'}
        animation={state === 'loading' ? 'fade-in 0s 200ms backwards' : undefined}
      >
        {state === 'loading' && (
          <Spinner aria-hidden size="xs" flexShrink={0} _motionReduce={{ animation: 'none' }} />
        )}
        {t(statusLabels[state])}
      </HStack>
      {state === 'error' && (
        <Button size="sm" variant="outline" minH={11} onClick={onRetry}>
          {t('common.tryAgain')}
        </Button>
      )}
    </Stack>
  );
}
