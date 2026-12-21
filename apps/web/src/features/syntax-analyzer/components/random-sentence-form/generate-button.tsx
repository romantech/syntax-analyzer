import { Box, Button, type ButtonProps } from '@chakra-ui/react';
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
  const { data: count } = useRemainingCountQuery({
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
        {...buttonProps}
        disabled={buttonProps.disabled || count === undefined || count === 0}
      >
        {t('generator.generateCount', { count: sentenceCount })}
      </Button>
      {count === 0 && (
        <Box flexBasis="100%">
          <UsageLimitMessage feature="random_sentence" />
        </Box>
      )}
    </>
  );
}
