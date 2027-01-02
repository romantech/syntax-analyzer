import {
  Button,
  Highlight,
  HStack,
  IconButton,
  type IconButtonProps,
  StackSeparator,
  Text,
  VStack,
} from '@chakra-ui/react';
import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Tooltip } from '@/base';
import { COPY_SENTENCE_SUCCESS_TOAST_DURATION } from '@/features/syntax-editor/constants/settings';
import { showToast } from '@/lib/toast';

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
        <HStack as="li" key={result} align="center" gap={{ base: 2, md: 3 }} py={2}>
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
          <HStack flexShrink={0} gap={1}>
            {result === sentence.trim() ? (
              <Text me={1} color="teal.fg" fontSize="sm" fontWeight="medium" whiteSpace="nowrap">
                {t('generator.sentenceInInput')}
              </Text>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                minH={{ base: 11, lg: 8 }}
                px={3}
                aria-label={t('generator.useSentenceLabel', { sentence: result })}
                onClick={() => onUseSentence(result)}
              >
                {t('generator.useSentence')}
              </Button>
            )}
            <Tooltip label={t('generator.copy')}>
              <IconButton
                {...resultActionProps}
                aria-label={t('generator.copySentence', { sentence: result })}
                onClick={() => copySentence(result)}
              >
                <Copy aria-hidden />
              </IconButton>
            </Tooltip>
          </HStack>
        </HStack>
      ))}
    </VStack>
  );
}
