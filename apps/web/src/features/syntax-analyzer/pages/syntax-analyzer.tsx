import { Box, Grid, Heading, Stack } from '@chakra-ui/react';
import { useMutationState, useQueryClient } from '@tanstack/react-query';
import { Provider } from 'jotai';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Layout } from '@/base';
import {
  AnalysisForm,
  AnalysisLoadIndicator,
  CREATE_ANALYSIS_BASE_KEY,
  cancelPendingAnalysis,
  LoadingTransition,
  RemainingCounts,
} from '@/features/syntax-analyzer';
import {
  readAnalyzerListTab,
  subscribeAnalyzerListTab,
  writeAnalyzerListTab,
} from '@/features/syntax-analyzer/helpers/analyzer-session';
import SentenceList from '@/features/syntax-editor/components/sentence-manager/sentence-list';
import {
  analysisStore,
  readStoredUserAnalyses,
  userAnalysisListAtom,
} from '@/features/syntax-editor/store/analysis-store';
import type { AnalysisSource } from '@/features/syntax-editor/types/analysis';

function hasStoredUserAnalyses() {
  try {
    const stored = readStoredUserAnalyses();
    return Array.isArray(stored) && stored.length > 0;
  } catch {
    return analysisStore.get(userAnalysisListAtom).length > 0;
  }
}

function getInitialListTab(): AnalysisSource {
  return readAnalyzerListTab() ?? (hasStoredUserAnalyses() ? 'user' : 'sample');
}

export default function SyntaxAnalyzer() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search] = useSearchParams();
  const [activeTab, setActiveTab] = useState<AnalysisSource>(getInitialListTab);
  const handleTabChange = (tab: string) => {
    setActiveTab(writeAnalyzerListTab(tab));
  };
  useEffect(() => subscribeAnalyzerListTab(setActiveTab), []);
  const pendingAnalyses = useMutationState({
    filters: { mutationKey: CREATE_ANALYSIS_BASE_KEY, status: 'pending' },
    select: ({ state }) => ({
      isPaused: state.isPaused,
      draft: (state.context as { draft?: string } | undefined)?.draft,
    }),
  });
  const isLoading = pendingAnalyses.length > 0;
  const submittedSentence = pendingAnalyses.at(-1)?.draft;

  return (
    <Layout maxW="none" display="flex" flexDirection="column" overflow="hidden">
      <LoadingTransition
        w="full"
        maxW="8xl"
        mx="auto"
        isLoading={isLoading}
        inert={isLoading}
        type="content"
      >
        <Grid
          py={{ base: 6, lg: 10 }}
          templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 11fr) minmax(0, 9fr)' }}
          templateAreas={{
            base: '"counter" "composer" "library"',
            lg: '"composer counter" "composer library"',
          }}
          templateRows={{ lg: 'auto 1fr' }}
          rowGap={6}
        >
          <Stack
            gridArea="composer"
            gap={5}
            minW={0}
            borderInlineEndWidth={{ lg: 1 }}
            pe={{ lg: 9 }}
          >
            <Heading as="h1" size={{ base: 'xl', lg: '2xl' }}>
              {t('analyzer.title')}
            </Heading>
            <AnalysisForm
              defaultGeneratorOpen={search.has('generate')}
              onSentenceAdded={() => handleTabChange('user')}
            />
          </Stack>
          <Box gridArea="counter" ps={{ lg: 9 }}>
            <RemainingCounts />
          </Box>
          <Stack gridArea="library" minW={0} mt={{ mdDown: 2 }} ps={{ lg: 9 }} gap={3}>
            <Heading as="h2" size={{ base: 'lg', lg: 'xl' }}>
              {t('editor.sentenceList')}
            </Heading>
            <Provider store={analysisStore}>
              <SentenceList activeTab={activeTab} onTabChange={handleTabChange} />
            </Provider>
          </Stack>
        </Grid>
      </LoadingTransition>
      {isLoading && (
        <AnalysisLoadIndicator
          isPaused={pendingAnalyses.every(({ isPaused }) => isPaused)}
          submittedSentence={submittedSentence}
          onCancel={() => cancelPendingAnalysis(queryClient)}
        />
      )}
    </Layout>
  );
}
