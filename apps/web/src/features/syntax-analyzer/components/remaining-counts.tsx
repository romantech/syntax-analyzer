import { Box, Button, Flex, Grid, Skeleton, Stack, Text } from '@chakra-ui/react';
import { Trans, useTranslation } from 'react-i18next';

import {
  DAILY_ANALYSIS_LIMIT,
  DAILY_SENTENCE_LIMIT,
  useRemainingCountQuery,
} from '@/features/syntax-analyzer';

export default function RemainingCounts() {
  const { t } = useTranslation();
  const { data, isPending, isLoadingError, refetch } = useRemainingCountQuery();
  const quotas = [
    {
      label: t('analyzer.remainingLabel'),
      remaining: data?.analysis,
      limit: data?.limits?.analysis ?? DAILY_ANALYSIS_LIMIT,
    },
    {
      label: t('generator.remainingLabel'),
      remaining: data?.random_sentence,
      limit: data?.limits?.random_sentence ?? DAILY_SENTENCE_LIMIT,
    },
  ];

  return (
    <>
      <Grid
        as="dl"
        containerType="inline-size"
        templateColumns="repeat(2, minmax(0, 1fr))"
        bg="bg.subtle"
        borderWidth={1}
        borderRadius="lg"
        aria-live="polite"
        aria-busy={isPending}
      >
        {quotas.map(({ label, remaining, limit }) => {
          const exhausted = remaining === 0;
          const low = remaining !== undefined && remaining <= 2;
          const countColor = exhausted ? 'red.fg' : low ? 'orange.fg' : 'fg';

          return (
            <Stack
              key={label}
              gap={1}
              px={{ base: 3, md: 4 }}
              py={3}
              _last={{ borderStartWidth: 1 }}
              css={{
                '@container (width < 16rem)': {
                  gridColumn: '1 / -1',
                  _last: { borderStartWidth: 0, borderTopWidth: 1 },
                },
              }}
            >
              <Text as="dt" fontSize="sm" color="fg.muted">
                {label}
              </Text>
              <Box as="dd" m={0} fontSize="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
                <Text as="span" whiteSpace="nowrap">
                  <Trans
                    t={t}
                    i18nKey="analyzer.quota"
                    values={{ remaining: remaining ?? '—', limit }}
                    components={{
                      count: (
                        <Skeleton
                          as="span"
                          loading={isPending}
                          display="inline-block"
                          minW={isPending ? '2ch' : undefined}
                          fontSize="2xl"
                          fontWeight="bold"
                          color={isPending ? undefined : countColor}
                        />
                      ),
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
      {isLoadingError && (
        <Flex mt={2} align="center" gap={2} flexWrap="wrap">
          <Text role="alert" fontSize="sm" color="fg.error">
            {t('analyzer.quotaError')}
          </Text>
          <Button
            type="button"
            variant="outline"
            size="sm"
            minH={11}
            onClick={() => void refetch()}
          >
            {t('common.tryAgain')}
          </Button>
        </Flex>
      )}
    </>
  );
}
