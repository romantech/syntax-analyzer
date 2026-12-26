import { Box, Checkbox, Stack, Text } from '@chakra-ui/react';
import { useId, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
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
  onChange: (value: Sharing) => void;
  onClose: () => void;
  onSave: (value: Sharing, transferAgreed: boolean) => void;
  finalFocusEl: () => HTMLButtonElement | null;
}

export function SharingDialog({
  choice,
  onChange,
  onClose,
  onSave,
  finalFocusEl,
}: SharingDialogProps) {
  const { t } = useTranslation();
  const statsRef = useRef<HTMLInputElement>(null);
  const statsId = useId();
  const replayId = useId();
  const saved = useSyncExternalStore(subscribeToSharing, readSharing);
  const [transferAgreed, setTransferAgreed] = useState(false);
  const needsTransfer = requiresTransferConsent(saved, choice ?? 'off');
  const changeChoice = (next: Sharing) => {
    setTransferAgreed(false);
    onChange(next);
  };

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
      bodyContent={
        <Stack
          gap={3}
          fontSize="sm"
          lineHeight="base"
          wordBreak="normal"
          css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
        >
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
            <Stack id={statsId} gap={1} color="fg.muted">
              {needsTransfer && !transferAgreed && (
                <Text role="status" color="teal.fg">
                  {t('analytics.transferHint')}
                </Text>
              )}
              <Text>{t('analytics.purpose')}</Text>
              <Text>{t('analytics.statsRetention')}</Text>
              <Text color="fg" mt={1}>
                {t('analytics.statisticsQuota')}
              </Text>
            </Stack>
          </Box>
          <Box borderTopWidth="1px" pt={2}>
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
            <Stack id={replayId} gap={1} color="fg.muted">
              <Text>{t('analytics.replayRequiresStats')}</Text>
              <Text>{t('analytics.masking')}</Text>
              <Text>{t('analytics.replayRetention')}</Text>
            </Stack>
          </Box>
          <TransferConsent
            required={needsTransfer}
            checked={transferAgreed}
            onChange={setTransferAgreed}
          />
          <Text color="fg.muted" fontSize="sm">
            {t('analytics.privacy')}
          </Text>
        </Stack>
      }
      confirmLabel={choice === 'off' ? t('analytics.saveWithoutSharing') : t('common.save')}
      confirmDisabled={needsTransfer && !transferAgreed}
      onConfirm={() => {
        if (choice) onSave(choice, transferAgreed);
        setTransferAgreed(false);
      }}
    />
  );
}
