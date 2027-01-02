import { Box, List, Stack, Text } from '@chakra-ui/react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { TransferConsent } from '@/base/components/layout/transfer-consent';
import ConfirmModal from '@/base/components/modal/confirm-modal';
import {
  cancelPendingOrScheduledSharingBanner,
  canOfferStatistics,
  setSharing,
  shouldShowSharingBanner,
  subscribeToSharing,
} from '@/lib/product-analytics';
import { showToast } from '@/lib/toast';
import { type QuotaFeature, useRemainingCountQuery } from '../api/get-remaining-counts';
import type { Prompt } from './quota-sharing';

const shownKey = 'syntax-analyzer-quota-prompt-at';
const day = 24 * 60 * 60 * 1000;

export function useSharingAvailable(feature: QuotaFeature, enabled = false) {
  const { t } = useTranslation();
  const eligible = useSyncExternalStore(subscribeToSharing, canOfferStatistics);
  const { data, isSuccess, isFetching, isPending } = useRemainingCountQuery({
    enabled,
    retryOnMount: false,
    refetchOnMount: (query) => query.state.status !== 'error',
  });
  return {
    title: {
      analysis: t('quotaPrompt.analysis'),
      random_sentence: t('quotaPrompt.generation'),
      explanation: t('quotaPrompt.explanation'),
    }[feature],
    remaining: isSuccess ? data[feature] : undefined,
    loading: isFetching || isPending,
    available:
      eligible &&
      isSuccess &&
      data[feature] === 0 &&
      Array.isArray(data.sharingAvailable) &&
      data.sharingAvailable.includes(feature),
  };
}

export default function QuotaSharingDialog({
  request,
  close,
}: {
  request: Prompt;
  close: () => void;
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { feature, manual, path } = request;
  const { available, loading, title, remaining } = useSharingAvailable(feature, true);
  const [state, setState] = useState<'waiting' | 'open' | 'accepted'>(() =>
    manual && available ? 'open' : 'waiting',
  );
  const [transferAgreed, setTransferAgreed] = useState(false);

  useEffect(() => {
    if (location.pathname !== path) return close();
    if (state === 'accepted') {
      if (loading) return;
      // Applying tags hides the editor's analysis button and its remaining count.
      const message =
        feature === 'analysis' && remaining !== undefined
          ? t('editor.aiAnalysisRemaining', { remaining })
          : t('analytics.saved');
      queueMicrotask(() => showToast({ title: message, status: 'success' }));
      return close();
    }
    if (!loading && !available) return close();
    // The URL can change before React commits the editor.
    if (pathname !== path || state === 'open') return;
    if (manual) {
      if (!available) return;
      cancelPendingOrScheduledSharingBanner();
      return setState('open');
    }
    if (loading) return;

    // Let navigation and result rendering finish before taking focus.
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        await navigator.locks.request(shownKey, { signal: controller.signal }, () => {
          const now = Date.now();
          if (
            document.hidden ||
            !canOfferStatistics() ||
            shouldShowSharingBanner() ||
            document.querySelector('[aria-modal="true"]') ||
            now - Number(localStorage.getItem(shownKey)) < day
          )
            return close();
          cancelPendingOrScheduledSharingBanner();
          localStorage.setItem(shownKey, String(now));
          setState('open');
        });
      } catch {
        // Without shared storage or a lock only allow manual opening.
        if (!controller.signal.aborted) close();
      }
    }, 1200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [available, close, feature, loading, manual, path, pathname, remaining, state, t]);

  return (
    <ConfirmModal
      role="dialog"
      isOpen={state === 'open' && available}
      onClose={close}
      headerContent={title}
      footerNotice={
        !transferAgreed ? (
          <Text fontSize="xs" color="teal.fg" fontWeight="medium">
            {t('analytics.transferHint')}
          </Text>
        ) : undefined
      }
      bodyContent={
        <Stack gap={3}>
          <Box p={3} bg="bg.subtle" borderWidth={1} borderColor="border" borderRadius="md">
            <Text fontSize="sm" fontWeight="semibold">
              {t('quotaPrompt.limits')}
            </Text>
          </Box>
          <List.Root ps={4} gap={1.5} fontSize="sm" color="fg.muted">
            <List.Item>{t('analytics.purpose')}</List.Item>
            <List.Item>
              {t('analytics.statsRetention')} {t('quotaPrompt.optional')}
            </List.Item>
          </List.Root>
          <TransferConsent
            required
            subject="stats"
            showHint={false}
            checked={transferAgreed}
            onChange={setTransferAgreed}
          />
        </Stack>
      }
      cancelLabel={t('quotaPrompt.later')}
      confirmLabel={t('quotaPrompt.share')}
      confirmDisabled={!transferAgreed}
      onConfirm={() => {
        if (!canOfferStatistics()) return close();
        if (setSharing('stats', transferAgreed)) return setState('accepted');
        showToast({ title: t('analytics.storageError'), status: 'error' });
        close();
      }}
    />
  );
}
