import { Text } from '@chakra-ui/react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { forwardRef, type PropsWithChildren } from 'react';

import {
  CONSTITUENT_DATA_ATTRS,
  deleteModeAtom,
  resetControlPanelAtom,
  selectedTokenRangeAtom,
  useSentenceHandler,
} from '@/features/syntax-editor';

const Sentence = forwardRef<
  HTMLParagraphElement,
  PropsWithChildren<{ id: string; isTapMode: boolean; animateTagColors: boolean }>
>(function Sentence({ children, id, isTapMode, animateTagColors }, ref) {
  const isDeleteMode = useAtomValue(deleteModeAtom);
  const [range, setRange] = useAtom(selectedTokenRangeAtom);
  const resetControls = useSetAtom(resetControlPanelAtom);
  const { showDuplicateCursor, ...handlers } = useSentenceHandler(isTapMode);

  return (
    <Text
      asChild
      ref={ref}
      fontSize={isTapMode ? '2xl' : '3xl'}
      fontWeight="bold"
      whiteSpace="nowrap"
      w="max-content"
      minW="full"
      px="1px"
      userSelect={isTapMode ? 'none' : 'auto'}
      color="gray.700"
      _dark={{ color: 'gray.300' }}
      cursor={showDuplicateCursor ? 'not-allowed' : isDeleteMode ? 'pointer' : 'auto'}
      {...handlers}
      onKeyDown={(event) => {
        if (event.metaKey || event.altKey || event.ctrlKey) return;
        const target = event.target;
        if (!(target instanceof HTMLElement) || !target.hasAttribute(CONSTITUENT_DATA_ATTRS.INDEX))
          return;
        if (event.key === 'Escape') {
          if (range) setRange(null);
          else {
            resetControls();
            event.currentTarget.closest<HTMLElement>('[data-sentence-viewport]')?.focus();
          }
          return;
        }
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const index = Number(target.getAttribute(CONSTITUENT_DATA_ATTRS.INDEX));
        const next = index + (event.key === 'ArrowLeft' ? -1 : 1);
        event.currentTarget
          .querySelector<HTMLElement>(`[${CONSTITUENT_DATA_ATTRS.INDEX}="${next}"]`)
          ?.focus();
      }}
    >
      <p
        id={id}
        lang="en"
        translate="no"
        className="notranslate"
        data-animate-tag-colors={animateTagColors || undefined}
      >
        {children}
      </p>
    </Text>
  );
});

export default Sentence;
