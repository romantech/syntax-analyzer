import {
  Highlight,
  HStack,
  IconButton,
  type IconButtonProps,
  StackSeparator,
  Text,
  VStack,
} from '@chakra-ui/react';
import { ArrowUpToLine, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Tooltip } from '@/base';
import { useCopySentence } from '@/features/syntax-editor/hooks/use-copy-sentence';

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

  const copySentence = useCopySentence();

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
        <HStack as="li" key={result} align="center" gap={{ base: 1, md: 2 }} py={2}>
          <Text
            data-ph-mask=""
            lang="en"
            flex={1}
            minW={0}
            overflowWrap="anywhere"
            css={{ '& mark': { color: 'teal.fg', fontWeight: 'bold' } }}
          >
            <Highlight query={query} ignoreCase>
              {result}
            </Highlight>
          </Text>
          <HStack flexShrink={0} gap={0}>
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
                  <ArrowUpToLine aria-hidden />
                </IconButton>
              </Tooltip>
            )}
            <IconButton
              {...resultActionProps}
              aria-label={t('generator.copySentence', { sentence: result })}
              onClick={() => copySentence(result)}
            >
              <Copy aria-hidden />
            </IconButton>
          </HStack>
        </HStack>
      ))}
    </VStack>
  );
}
