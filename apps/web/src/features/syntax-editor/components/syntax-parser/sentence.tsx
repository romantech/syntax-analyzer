import { Text } from '@chakra-ui/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { forwardRef, type PropsWithChildren } from 'react';

import {
  deleteModeAtom,
  selectedTokenRangeAtom,
  useSentenceHandler,
} from '@/features/syntax-editor';

const Sentence = forwardRef<
  HTMLParagraphElement,
  PropsWithChildren<{ id: string; isTapMode: boolean; animateTagColors: boolean }>
>(function Sentence({ children, id, isTapMode, animateTagColors }, ref) {
  const isDeleteMode = useAtomValue(deleteModeAtom);
  const setRange = useSetAtom(selectedTokenRangeAtom);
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
        if (event.key === 'Escape') setRange(null);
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
