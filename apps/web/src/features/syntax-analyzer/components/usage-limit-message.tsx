import { Button, Flex, Text } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import type { QuotaFeature } from '../api/get-remaining-counts';
import { useQuotaPrompt } from './quota-sharing';
import { useSharingAvailable } from './quota-sharing-dialog';

export default function UsageLimitMessage({
  feature,
  result = false,
}: {
  feature: QuotaFeature;
  result?: boolean;
}) {
  const { t } = useTranslation();
  const prompt = useQuotaPrompt();
  const { available, loading, title } = useSharingAvailable(feature);
  if (result && !available) return null;

  const exhaustedMessage = {
    analysis: t('analyzer.exhausted'),
    random_sentence: t('generator.exhausted'),
    explanation: t('explanation.exhausted'),
  }[feature];

  return (
    <Flex align="center" flexWrap="wrap" gapX={2} fontSize="sm" color="fg.muted">
      <Text role="status">{available ? title : exhaustedMessage}</Text>
      {available && !loading && (
        <Button
          type="button"
          variant="plain"
          size="sm"
          minH={11}
          color="teal.fg"
          onClick={() => prompt(feature, { manual: true })}
        >
          {t('quotaPrompt.more')}
        </Button>
      )}
    </Flex>
  );
}
