import { useTranslation } from 'react-i18next';

import { COPY_SENTENCE_SUCCESS_TOAST_DURATION } from '@/features/syntax-editor/constants/settings';
import { showToast } from '@/lib/toast';

export function useCopySentence() {
  const { t } = useTranslation();

  return async (sentence: string) => {
    try {
      await navigator.clipboard.writeText(sentence);
      showToast({
        title: t('generator.copied'),
        status: 'success',
        duration: COPY_SENTENCE_SUCCESS_TOAST_DURATION,
      });
    } catch {
      showToast({ title: t('generator.copyError'), status: 'error' });
    }
  };
}
