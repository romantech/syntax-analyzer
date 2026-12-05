import { Box, Grid, Skeleton, Stack, Text } from '@chakra-ui/react';
import { Trans, useTranslation } from 'react-i18next';

import {
  DAILY_ANALYSIS_LIMIT,
  DAILY_SENTENCE_LIMIT,
  useRemainingCountQuery,
} from '@/features/syntax-analyzer';

export default function RemainingCounts() {
  const { t } = useTranslation();
  const { data } = useRemainingCountQuery();
  const quotas = [
    { label: t('analyzer.remainingLabel'), remaining: data.analysis, limit: DAILY_ANALYSIS_LIMIT },
    {
      label: t('generator.remainingLabel'),
      remaining: data.random_sentence,
      limit: DAILY_SENTENCE_LIMIT,
    },
  ];

  return (
    <Grid
      as="dl"
      templateColumns="repeat(2, minmax(0, 1fr))"
      bg="bg.subtle"
      borderWidth={1}
      borderRadius="lg"
      aria-live="polite"
    >
      {quotas.map(({ label, remaining, limit }) => {
        const exhausted = remaining === 0;
        const countColor = exhausted ? 'red.fg' : remaining <= 2 ? 'orange.fg' : 'fg';

        return (
          <Stack key={label} gap={1} px={{ base: 3, md: 4 }} py={3} _last={{ borderStartWidth: 1 }}>
            <Text as="dt" fontSize="sm" color="fg.muted">
              {label}
            </Text>
            <Box as="dd" m={0} fontSize="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
              <Text as="span" whiteSpace="nowrap">
                <Trans
                  t={t}
                  i18nKey="analyzer.quota"
                  values={{ remaining, limit }}
                  components={{
                    count: <Text as="span" fontSize="2xl" fontWeight="bold" color={countColor} />,
                  }}
                />
              </Text>
              {exhausted && (
                <Text as="span" ms={2} fontSize="xs" color="red.fg" whiteSpace="nowrap">
                  {t('analyzer.exhaustedToday')}
                </Text>
              )}
            </Box>
          </Stack>
        );
      })}
    </Grid>
  );
}

RemainingCounts.Skeleton = () => <Skeleton h={20} borderRadius="lg" />;
