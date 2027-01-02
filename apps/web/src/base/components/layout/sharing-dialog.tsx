import { Box, Checkbox, Stack, Text } from '@chakra-ui/react';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { usePrefersReducedMotion } from '@/base/hooks';
import {
  readSharing,
  requiresTransferConsent,
  type Sharing,
  subscribeToSharing,
} from '@/lib/product-analytics';
import ConfirmModal from '../modal/confirm-modal';
import { TransferConsent } from './transfer-consent';

interface SharingDialogProps {
  choice?: Sharing;
  saveError?: string;
  onChange: (value: Sharing) => void;
  onClose: () => void;
  onSave: (value: Sharing, transferAgreed: boolean) => boolean;
  finalFocusEl: () => HTMLElement | null;
}

export function SharingDialog({
  choice,
  saveError,
  onChange,
  onClose,
  onSave,
  finalFocusEl,
}: SharingDialogProps) {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const statsRef = useRef<HTMLInputElement>(null);
  const transferRef = useRef<HTMLDivElement>(null);
  const prevNeedsTransfer = useRef(false);
  const statsId = useId();
  const replayId = useId();
  const saved = useSyncExternalStore(subscribeToSharing, readSharing);
  const [transferAgreed, setTransferAgreed] = useState(false);
  const needsTransfer = requiresTransferConsent(saved, choice ?? 'off');
  const changeChoice = (next: Sharing) => {
    setTransferAgreed(false);
    onChange(next);
  };

  useEffect(() => {
    if (choice && needsTransfer && !prevNeedsTransfer.current) {
      transferRef.current?.scrollIntoView({
        block: 'nearest',
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
    prevNeedsTransfer.current = Boolean(choice && needsTransfer);
  }, [choice, needsTransfer, reducedMotion]);

  const footerNotice = saveError ? (
    <Text role="alert" fontSize="sm" color="fg.error" fontWeight="medium">
      {saveError}
    </Text>
  ) : needsTransfer && !transferAgreed ? (
    <Text fontSize="xs" color="teal.fg" fontWeight="medium">
      {t('analytics.transferHint')}
    </Text>
  ) : undefined;

  return (
    <ConfirmModal
      role="dialog"
      isOpen={!!choice}
      initialFocusEl={() => statsRef.current}
      finalFocusEl={finalFocusEl}
      onClose={() => {
        setTransferAgreed(false);
        onClose();
      }}
      headerContent={t('analytics.settings')}
      footerNotice={footerNotice}
      bodyContent={
        <Stack gap={3} fontSize="sm" lineHeight="base">
          <Box>
            <Checkbox.Root
              colorPalette="teal"
              minH="44px"
              checked={choice === 'stats' || choice === 'replay'}
              onCheckedChange={({ checked }) => changeChoice(checked ? 'stats' : 'off')}
            >
              <Checkbox.HiddenInput ref={statsRef} aria-describedby={statsId} />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label fontWeight="semibold">{t('analytics.stats')}</Checkbox.Label>
            </Checkbox.Root>
            <Stack id={statsId} gap={1.5} ps={7} color="fg.muted">
              <Text>{t('analytics.purpose')}</Text>
              <Text>{t('analytics.statsRetention')}</Text>
              <Text color="fg" fontWeight="medium">
                {t('quotaPrompt.limits')}
              </Text>
            </Stack>
          </Box>
          <Box borderTopWidth="1px" borderColor="border" pt={2.5}>
            <Checkbox.Root
              colorPalette="teal"
              minH="44px"
              disabled={choice === 'off'}
              checked={choice === 'replay'}
              onCheckedChange={({ checked }) => changeChoice(checked ? 'replay' : 'stats')}
            >
              <Checkbox.HiddenInput aria-describedby={replayId} />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label fontWeight="semibold">{t('analytics.replay')}</Checkbox.Label>
            </Checkbox.Root>
            <Stack id={replayId} gap={1.5} ps={7} color="fg.muted">
              {choice === 'off' && <Text>{t('analytics.replayRequiresStats')}</Text>}
              <Text>{t('analytics.masking')}</Text>
              <Text>{t('analytics.replayRetention')}</Text>
            </Stack>
          </Box>
          <TransferConsent
            containerRef={transferRef}
            required={needsTransfer}
            showHint={false}
            checked={transferAgreed}
            onChange={setTransferAgreed}
          />
          <Text color="fg.muted" fontSize="xs" lineHeight="base">
            {t('analytics.privacy')}
          </Text>
        </Stack>
      }
      confirmLabel={choice === 'off' ? t('analytics.saveWithoutSharing') : t('common.save')}
      confirmDisabled={needsTransfer && !transferAgreed}
      onConfirm={() => {
        if (choice && onSave(choice, transferAgreed)) {
          setTransferAgreed(false);
        }
      }}
    />
  );
}
