import { Box, Grid, Heading, Stack } from '@chakra-ui/react';
import { useIsMutating } from '@tanstack/react-query';
import { Provider } from 'jotai';
import { Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Layout } from '@/base';
import {
  AnalysisForm,
  AnalysisLoadIndicator,
  CREATE_ANALYSIS_BASE_KEY,
  LoadingTransition,
  RemainingCounts,
} from '@/features/syntax-analyzer';
import { analysisStore, SentenceList } from '@/features/syntax-editor';

export default function SyntaxAnalyzer() {
  const { t } = useTranslation();
  const [search] = useSearchParams();
  const [activeTab, setActiveTab] = useState('user');
  const isLoading = useIsMutating({ mutationKey: CREATE_ANALYSIS_BASE_KEY }) > 0;

  return (
    <Layout maxW="none" position="relative" overflow="hidden" py={{ base: 6, lg: 10 }}>
      <LoadingTransition
        maxW="8xl"
        mx="auto"
        isLoading={isLoading}
        inert={isLoading}
        type="content"
      >
        <Grid
          templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 9fr) minmax(0, 11fr)' }}
          templateAreas={{
            base: '"counter" "composer" "library"',
            lg: '"counter composer" "library composer"',
          }}
          templateRows={{ lg: 'auto 1fr' }}
          rowGap={6}
        >
          <Box gridArea="counter" pe={{ lg: 9 }}>
            <Suspense fallback={<RemainingCounts.Skeleton />}>
              <RemainingCounts />
            </Suspense>
          </Box>
          <Stack
            gridArea="composer"
            gap={5}
            minW={0}
            borderInlineStartWidth={{ lg: 1 }}
            ps={{ lg: 9 }}
          >
            <Heading as="h1" size={{ base: 'xl', lg: '2xl' }}>
              {t('analyzer.title')}
            </Heading>
            <Suspense fallback={<AnalysisForm.Skeleton />}>
              <AnalysisForm
                defaultGeneratorOpen={search.has('generate')}
                onSentenceAdded={() => setActiveTab('user')}
              />
            </Suspense>
          </Stack>
          <Stack gridArea="library" minW={0} mt={{ mdDown: 2 }} pe={{ lg: 9 }} gap={3}>
            <Heading as="h2" size={{ base: 'xl', lg: '2xl' }}>
              {t('editor.sentenceList')}
            </Heading>
            <Provider store={analysisStore}>
              <SentenceList activeTab={activeTab} onTabChange={setActiveTab} />
            </Provider>
          </Stack>
        </Grid>
      </LoadingTransition>
      <AnalysisLoadIndicator play={isLoading} />
    </Layout>
  );
}
