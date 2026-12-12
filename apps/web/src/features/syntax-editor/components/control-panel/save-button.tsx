import { IconButton } from '@chakra-ui/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Save } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmPopover } from '@/base';
import {
  CONTROL_OPEN_POPUP_DELAY,
  isSegmentTouchedAtom,
  SAVE_SEGMENT_DELAY,
  SAVE_SEGMENT_SUCCESS_TOAST_DURATION,
  saveHistorySegmentAtom,
} from '@/features/syntax-editor';
import { showToast } from '@/lib/toast';

export default function SaveButton() {
  const { t } = useTranslation();
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const saveHistorySegment = useSetAtom(saveHistorySegmentAtom);

  const [isLoading, setIsLoading] = useState(false);

  const onSave = () => {
    const result = saveHistorySegment();
    if (result !== 'saved') {
      const title = {
        missing: t('editor.sentenceRemoved'),
        conflict: t('editor.sentenceSaveConflict'),
        'storage-error': t('editor.sentenceChangesSaveError'),
      }[result];
      showToast({ title, status: 'error' });
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      showToast({
        title: t('editor.saved'),
        status: 'success',
        duration: SAVE_SEGMENT_SUCCESS_TOAST_DURATION,
      });
    }, SAVE_SEGMENT_DELAY);
  };

  return (
    <ConfirmPopover
      onConfirm={onSave}
      headerText={t('editor.saveConfirm')}
      confirmLabel={t('common.save')}
      tooltipLabel={t('editor.save')}
      tooltipDelay={CONTROL_OPEN_POPUP_DELAY}
    >
      <IconButton
        variant="subtle"
        aria-label={t('editor.save')}
        disabled={!isTouched}
        loading={isLoading}
      >
        <Save />
      </IconButton>
    </ConfirmPopover>
  );
}
