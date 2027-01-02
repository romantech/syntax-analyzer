import { Button, type ButtonProps } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

import { SENTENCE_CONTROL_HEIGHT, useRemainingCountQuery } from '@/features/syntax-analyzer';

export default function GenerateButton({
  sentenceCount,
  ...buttonProps
}: ButtonProps & { sentenceCount: number }) {
  const { t } = useTranslation();
  const { data: count, isPending: isQuotaPending } = useRemainingCountQuery({
    select: (data) => data.random_sentence,
  });

  return (
    <Button
      variant="outline"
      colorPalette="teal"
      h={SENTENCE_CONTROL_HEIGHT}
      px={5}
      fontVariantNumeric="tabular-nums"
      aria-busy={isQuotaPending || Boolean(buttonProps.loading)}
      {...buttonProps}
      disabled={buttonProps.disabled || count === undefined || count === 0}
    >
      {t('generator.generateCount', { count: sentenceCount })}
    </Button>
  );
}
