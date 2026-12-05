import {
  Highlight,
  HStack,
  IconButton,
  type IconButtonProps,
  StackSeparator,
  Text,
  VStack,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { FiCopy, FiCornerLeftUp } from 'react-icons/fi';

import { Tooltip } from '@/base';
import { COPY_SENTENCE_SUCCESS_TOAST_DURATION } from '@/features/syntax-editor/constants/settings';
import { showToast } from '@/lib';

const resultActionProps = {
  type: 'button',
  variant: 'ghost',
  boxSize: 11,
  minW: 0,
  _hover: { bg: 'bg.muted' },
  _icon: { boxSize: 4 },
  css: { '@media (hover: hover) and (pointer: fine)': { w: 10 } },
} satisfies IconButtonProps;

interface RandomSentenceListProps {
  data: string[];
  query: string[];
  sentence: string;
  onUseSentence: (sentence: string) => void;
}

export default function RandomSentenceList({
  data,
  query,
  sentence,
  onUseSentence,
}: RandomSentenceListProps) {
  const { t } = useTranslation();

  const copySentence = async (sentence: string) => {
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

  return (
    <VStack
      as="ul"
      align="stretch"
      gap={0}
      listStyle="none"
      borderTopWidth={1}
      separator={<StackSeparator />}
    >
      {data.map((result) => (
        <HStack
          as="li"
          key={result}
          align={{ base: 'stretch', md: 'center' }}
          flexDir={{ base: 'column', md: 'row' }}
          gap={{ base: 1, md: 2 }}
          py={2}
        >
          <Text
            lang="en"
            flex={1}
            overflowWrap="anywhere"
            css={{ '& mark': { color: 'teal.fg', fontWeight: 'bold' } }}
          >
            <Highlight query={query} ignoreCase>
              {result}
            </Highlight>
          </Text>
          <HStack alignSelf={{ base: 'end', md: 'center' }} flexShrink={0} gap={0}>
            {result === sentence.trim() ? (
              <Text me={2} color="teal.fg" fontSize="sm">
                {t('generator.sentenceInInput')}
              </Text>
            ) : (
              <Tooltip label={t('generator.useSentence')}>
                <IconButton
                  {...resultActionProps}
                  aria-label={t('generator.useSentence')}
                  onClick={() => onUseSentence(result)}
                >
                  <FiCornerLeftUp aria-hidden />
                </IconButton>
              </Tooltip>
            )}
            <IconButton
              {...resultActionProps}
              aria-label={t('generator.copySentence', { sentence: result })}
              onClick={() => copySentence(result)}
            >
              <FiCopy aria-hidden />
            </IconButton>
          </HStack>
        </HStack>
      ))}
    </VStack>
  );
}
