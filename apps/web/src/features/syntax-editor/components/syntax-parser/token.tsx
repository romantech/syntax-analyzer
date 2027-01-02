import { Popover, Portal, Text, type TextProps } from '@chakra-ui/react';
import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import {
  CONSTITUENT_DATA_ATTRS,
  deleteModeAtom,
  selectedTagAtom,
  selectedTokenRangeAtom,
  taggingFeedbackAtom,
} from '@/features/syntax-editor';

interface TokenProps extends TextProps {
  token: string;
  index: number;
  isTapMode: boolean;
}

export default function Token({ token, index, isTapMode, ...textProps }: TokenProps) {
  const { t, i18n } = useTranslation();
  const feedback = useAtomValue(taggingFeedbackAtom);
  const range = useAtomValue(selectedTokenRangeAtom);
  const selectedTag = useAtomValue(selectedTagAtom);
  const isDeleteMode = useAtomValue(deleteModeAtom);
  const canSelect = !!selectedTag && !isDeleteMode;
  const isSelected =
    canSelect && range && index >= Math.min(...range) && index <= Math.max(...range);
  const showFeedback = !isTapMode && feedback?.interaction === 'drag' && feedback.end - 1 === index;
  const isDuplicate =
    !isTapMode &&
    feedback?.interaction === 'drag' &&
    feedback.reason === 'duplicate' &&
    index >= feedback.begin &&
    index < feedback.end;
  const dataAttrs = { [CONSTITUENT_DATA_ATTRS.INDEX]: index };

  return (
    <Popover.Root open={showFeedback} lazyMount autoFocus={false}>
      <Popover.Anchor asChild>
        <Text
          position="relative"
          as="span"
          zIndex={1}
          display={isTapMode ? 'inline-block' : undefined}
          minH={isTapMode ? '44px' : undefined}
          _focusVisible={{ outlineOffset: '-2px' }}
          role={canSelect ? 'button' : undefined}
          lang={canSelect ? i18n.resolvedLanguage : undefined}
          tabIndex={canSelect ? 0 : undefined}
          aria-label={canSelect ? t('editor.wordLabel', { index: index + 1, token }) : undefined}
          aria-pressed={canSelect ? !!isSelected : undefined}
          bg={isDuplicate ? 'bg.muted' : isSelected ? 'teal.muted' : undefined}
          color={isSelected ? 'teal.fg' : undefined}
          borderRadius="sm"
          onPointerDown={(event) => {
            if (isTapMode && canSelect) event.currentTarget.focus({ preventScroll: true });
          }}
          onKeyDown={(event) => {
            if (canSelect && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              if (!event.repeat) event.currentTarget.click();
            }
          }}
          {...dataAttrs}
          {...textProps}
        >
          {canSelect ? <span lang="en">{token}</span> : token}
        </Text>
      </Popover.Anchor>
      <Portal>
        <Popover.Positioner pointerEvents="none">
          <Popover.Content
            w="fit-content"
            bg="bg.muted"
            borderColor="gray.500"
            aria-label={t('editor.rangeHelp')}
          >
            <Popover.Body px={3} py={2} role="alert">
              {showFeedback &&
                (feedback.reason === 'duplicate'
                  ? t('editor.duplicateTag')
                  : t('editor.crossingRange'))}
            </Popover.Body>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover.Root>
  );
}
