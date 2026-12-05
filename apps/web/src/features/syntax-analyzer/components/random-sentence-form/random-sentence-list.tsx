import {
  Button,
  Highlight,
  HStack,
  IconButton,
  StackSeparator,
  Text,
  VStack,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiCopy } from 'react-icons/fi';

import { COPY_SENTENCE_SUCCESS_TOAST_DURATION } from '@/features/syntax-editor/constants/settings';
import { showToast } from '@/lib';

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
          <HStack alignSelf={{ base: 'end', md: 'center' }} flexShrink={0}>
            {result === sentence.trim() ? (
              <HStack minH={11} color="teal.fg" fontSize="sm">
                <FiCheck aria-hidden />
                <Text>{t('generator.sentenceInInput')}</Text>
              </HStack>
            ) : (
              <Button minH={11} size="sm" variant="outline" onClick={() => onUseSentence(result)}>
                {t('generator.useSentence')}
              </Button>
            )}
            <IconButton
              boxSize={11}
              variant="ghost"
              aria-label={t('generator.copySentence', { sentence: result })}
              onClick={() => copySentence(result)}
            >
              <FiCopy />
            </IconButton>
          </HStack>
        </HStack>
      ))}
    </VStack>
  );
}
