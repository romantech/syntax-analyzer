import { Button, Stack } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

import { TextPlaceholder } from '@/base';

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
      <TextPlaceholder
        role={state === 'error' ? 'alert' : 'status'}
        text={t(statusLabels[state])}
      />
      {state === 'error' && (
        <Button size="sm" variant="outline" minH={11} onClick={onRetry}>
          {t('common.tryAgain')}
        </Button>
      )}
    </Stack>
  );
}
