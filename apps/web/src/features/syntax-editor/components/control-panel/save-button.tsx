import { IconButton } from '@chakra-ui/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ConfirmPopover } from '@/base';
import {
  CONTROL_OPEN_POPUP_DELAY,
  isSegmentTouchedAtom,
  SAVE_SEGMENT_SUCCESS_TOAST_DURATION,
  saveHistorySegmentAtom,
  selectedAnalysisAtom,
} from '@/features/syntax-editor';
import { showToast } from '@/lib/toast';

export default function SaveButton() {
  const { t } = useTranslation();
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const saveHistorySegment = useSetAtom(saveHistorySegmentAtom);

  const isSample = useAtomValue(selectedAnalysisAtom)?.source === 'sample';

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

    showToast({
      title: isSample ? t('editor.sampleSaved') : t('editor.saved'),
      status: 'success',
      duration: SAVE_SEGMENT_SUCCESS_TOAST_DURATION,
    });
  };

  return (
    <ConfirmPopover
      onConfirm={onSave}
      headerText={isSample ? t('editor.sampleSaveConfirm') : t('editor.saveConfirm')}
      confirmLabel={t('common.save')}
      tooltipLabel={t('editor.save')}
      tooltipDelay={CONTROL_OPEN_POPUP_DELAY}
    >
      <IconButton variant="subtle" aria-label={t('editor.save')} disabled={!isTouched}>
        <Save />
      </IconButton>
    </ConfirmPopover>
  );
}
