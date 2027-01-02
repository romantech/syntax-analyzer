import { Button, Flex, Icon, Skeleton, Stack, Text } from '@chakra-ui/react';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import { Sparkles } from 'lucide-react';
import { type RefObject, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { ConfirmModal } from '@/base';
import {
  CREATE_ANALYSIS_BASE_KEY,
  getAnalysisTokenError,
  isAnalysisCanceled,
  REMAINING_COUNT_BASE_KEY,
  UsageLimitMessage,
  useCreateAnalysisMutation,
  useRemainingCountQuery,
} from '@/features/syntax-analyzer';
import { useQuotaPrompt } from '@/features/syntax-analyzer/components/quota-sharing';
import { translateValidationMessage } from '@/features/syntax-analyzer/schemes/validation-messages';
import { prepareSharingBanner, trackAnalysis } from '@/lib/product-analytics';
import { showToast } from '@/lib/toast';
import { router } from '@/routes';
import {
  analysisStore,
  hasAddedTagAtom,
  isCurrentStoredUserAnalysis,
  isSameUserAnalysis,
  isSegmentTouchedAtom,
  resetControlPanelAtom,
  saveHistorySegmentAtom,
  segmentHistoryAtom,
  selectedAnalysisAtom,
  updateSegmentHistoryAndIndexAtom,
  userAnalysisListAtom,
} from '../store';

export default function EditorAiAnalysis({
  isTapMode = false,
  sentenceRegionRef,
}: {
  isTapMode?: boolean;
  sentenceRegionRef: RefObject<HTMLDivElement | null>;
}) {
  const { t } = useTranslation();
  const prompt = useQuotaPrompt();
  const location = useLocation();
  const queryClient = useQueryClient();
  const selected = useAtomValue(selectedAnalysisAtom);
  const savedList = useAtomValue(userAnalysisListAtom);
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const hasTags = useAtomValue(hasAddedTagAtom);
  const descriptionId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirmation, setConfirmation] = useState<typeof selected>(null);
  const shouldShow =
    selected?.source === 'user' &&
    !isTouched &&
    !hasTags &&
    isSameUserAnalysis(
      savedList.find(({ id }) => id === selected.id),
      selected,
    );
  const inputError = selected && shouldShow ? getAnalysisTokenError(selected.sentence) : undefined;
  const {
    data: remaining,
    isPending: isQuotaPending,
    isError: isQuotaError,
    isFetching: isQuotaFetching,
    refetch,
  } = useRemainingCountQuery({
    enabled: shouldShow,
    select: ({ analysis }) => analysis,
  });
  const mutationKey = [...CREATE_ANALYSIS_BASE_KEY, 'editor', selected?.id];
  const isAnalyzing = useIsMutating({ mutationKey, exact: true }) > 0;
  const canAnalyze =
    shouldShow && !inputError && !isQuotaError && !isAnalyzing && (remaining ?? 0) > 0;
  const { mutate } = useCreateAnalysisMutation({
    mutationKey,
    meta: { invalidateQueries: REMAINING_COUNT_BASE_KEY },
    onMutate: () => ({
      selected,
      location: router.state.location,
      history: analysisStore.get(segmentHistoryAtom),
      finish: trackAnalysis('editor'),
    }),
    onSuccess: (result, { sentence }, request) => {
      if (
        !request?.selected ||
        router.state.location !== request.location ||
        router.state.navigation.state !== 'idle'
      ) {
        request?.finish?.('skipped');
        return;
      }
      if (
        request.selected !== analysisStore.get(selectedAnalysisAtom) ||
        request.history !== analysisStore.get(segmentHistoryAtom) ||
        analysisStore.get(isSegmentTouchedAtom) ||
        isCurrentStoredUserAnalysis(request.selected) === false
      ) {
        request.finish?.('skipped');
        showToast({ title: t('editor.aiAnalysisSkipped'), status: 'error' });
        return;
      }
      if (
        result.sentence.length !== sentence.length ||
        result.sentence.some((token, index) => token !== sentence[index])
      ) {
        request.finish?.('invalid_response');
        showToast({ title: t('common.requestError'), status: 'error' });
        return;
      }
      const receivedAt = performance.now();
      analysisStore.set(resetControlPanelAtom);
      analysisStore.set(updateSegmentHistoryAndIndexAtom, result.rootSegment, true);
      const saved = analysisStore.set(saveHistorySegmentAtom);
      request.finish?.(saved, receivedAt);
      prompt('analysis');
      sentenceRegionRef.current?.focus({ preventScroll: true });
      if (saved === 'saved') {
        prepareSharingBanner(request.selected.id, router.state.location.pathname);
        showToast({ title: t('editor.aiAnalysisApplied'), status: 'success' });
      } else {
        showToast({ title: t('editor.sentenceChangesSaveError'), status: 'error' });
      }
    },
    onError: (error, _variables, request) => {
      if (isAnalysisCanceled(error)) return;
      request?.finish?.(error);
      void queryClient.invalidateQueries({ queryKey: REMAINING_COUNT_BASE_KEY });
    },
  });

  if (!shouldShow) {
    return selected?.isAnalyzedByGPT && remaining === 0 ? (
      <UsageLimitMessage feature="analysis" result />
    ) : null;
  }

  const remainingText =
    remaining === undefined
      ? t('analyzer.remainingLabel')
      : t('editor.aiAnalysisRemaining', { remaining });
  const closeConfirmation = () => setConfirmation(null);

  return (
    <Stack align="start" gap={1} mt={isTapMode ? 0 : 3}>
      <Flex align="center" gapX={2} gapY={1} flexWrap="wrap">
        <Button
          ref={triggerRef}
          type="button"
          colorPalette="teal"
          variant="subtle"
          size="sm"
          minH={isTapMode ? 11 : 9}
          disabled={!canAnalyze}
          loading={isAnalyzing}
          loadingText={t('analyzer.loading')}
          aria-describedby={descriptionId}
          onClick={() => setConfirmation(selected)}
        >
          <Icon as={Sparkles} aria-hidden />
          {t('editor.aiAnalyze')}
        </Button>
        <Text role="status" fontSize="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
          {remainingText}
          {isQuotaPending && (
            <Skeleton as="span" display="inline-block" boxSize={3} ms={1} aria-hidden />
          )}
        </Text>
      </Flex>
      <Stack id={descriptionId} align="start" gap={1}>
        {inputError ? (
          <Text fontSize="sm" color="fg.muted">
            {translateValidationMessage(t, inputError)}
          </Text>
        ) : (
          remaining === 0 && !isQuotaError && <UsageLimitMessage feature="analysis" />
        )}
        {isQuotaError && (
          <Flex align="center" flexWrap="wrap" gap={2}>
            <Text role="alert" fontSize="sm" color="fg.error">
              {t('analyzer.quotaError')}
            </Text>
            <Button
              type="button"
              size="sm"
              minH={isTapMode ? 11 : undefined}
              variant="ghost"
              loading={isQuotaFetching}
              onClick={() => void refetch()}
            >
              {t('common.tryAgain')}
            </Button>
          </Flex>
        )}
      </Stack>
      <ConfirmModal
        isOpen={confirmation === selected}
        onClose={closeConfirmation}
        onConfirm={() => {
          closeConfirmation();
          if (
            !canAnalyze ||
            confirmation !== selected ||
            router.state.location.key !== location.key
          ) {
            return;
          }
          if (!isCurrentStoredUserAnalysis(selected)) {
            showToast({ title: t('editor.aiAnalysisSkipped'), status: 'error' });
            return;
          }
          mutate({ sentence: selected.sentence });
        }}
        finalFocusEl={() =>
          triggerRef.current?.disabled ? sentenceRegionRef.current : triggerRef.current
        }
        headerContent={t('analyzer.confirmTitle')}
        bodyContent={
          <>
            {t('editor.aiAnalysisConfirm')} {remainingText}
          </>
        }
        confirmLabel={t('analyzer.analyze')}
      />
    </Stack>
  );
}
