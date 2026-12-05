import { Box, Button, type ButtonProps, Skeleton } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

import {
  SENTENCE_CONTROL_HEIGHT,
  UsageLimitMessage,
  useRemainingCountQuery,
} from '@/features/syntax-analyzer';

export default function GenerateButton({
  sentenceCount,
  ...buttonProps
}: ButtonProps & { sentenceCount: number }) {
  const { t } = useTranslation();
  const { data: count = 0 } = useRemainingCountQuery({
    select: (data) => data.random_sentence,
  });

  return (
    <>
      <Button
        variant="outline"
        colorPalette="teal"
        h={SENTENCE_CONTROL_HEIGHT}
        px={5}
        fontVariantNumeric="tabular-nums"
        _light={{ borderColor: 'teal.action' }}
        disabled={count === 0}
        {...buttonProps}
      >
        {t('generator.generateCount', { count: sentenceCount })}
      </Button>
      {count === 0 && (
        <Box flexBasis="100%">
          <UsageLimitMessage />
        </Box>
      )}
    </>
  );
}

GenerateButton.Skeleton = () => <Skeleton h={SENTENCE_CONTROL_HEIGHT} w={32} />;
