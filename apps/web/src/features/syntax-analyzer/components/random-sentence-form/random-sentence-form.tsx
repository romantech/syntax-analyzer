import { HStack, Input, List, Stack, type StackProps, Text } from '@chakra-ui/react';
import { useId } from 'react';
import { FormProvider, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  AddTopicForm,
  GenerateButton,
  MAX_TOPIC_ADDITION,
  RandomSentenceList,
  SentenceCountPicker,
  TopicTagList,
  UsageLimitMessage,
  useRandomSentenceForm,
  useRemainingCountQuery,
} from '@/features/syntax-analyzer';

interface RandomSentenceFormProps extends StackProps {
  sentence: string;
  onUseSentence: (sentence: string) => void;
}

export default function RandomSentenceForm({
  sentence,
  onUseSentence,
  ...stackProps
}: RandomSentenceFormProps) {
  const { t } = useTranslation();
  const helperId = useId();
  const { data: remainingCount } = useRemainingCountQuery({
    select: (counts) => counts.random_sentence,
  });
  const isExhausted = remainingCount === 0;
  const {
    methods,
    isPending,
    data,
    generationError,
    submittedTopics,
    sentenceCount,
    generateSentences,
  } = useRandomSentenceForm();
  const { control, register } = methods;
  const topics = useWatch({ control, name: 'topics' });

  return (
    <Stack gap={3} {...stackProps}>
      <FormProvider {...methods}>
        <HStack flexWrap="wrap" align="start" gap={2}>
          <AddTopicForm flex="1 1 14rem" minW={0} disabled={isExhausted} describedBy={helperId} />
          <HStack flexWrap="wrap" align="start" maxW="full">
            <SentenceCountPicker disabled={isExhausted} />
            <GenerateButton
              sentenceCount={sentenceCount}
              onClick={generateSentences}
              loading={isPending}
            />
          </HStack>
          <Input {...register('topics')} hidden />
        </HStack>
        {isExhausted && <UsageLimitMessage feature="random_sentence" />}
        {generationError && !isExhausted && (
          <Text role="alert" fontSize="sm" color="fg.error">
            {!generationError.response
              ? t('generator.networkError')
              : generationError.response.status >= 500
                ? t('generator.serverError')
                : t('generator.requestError')}
          </Text>
        )}
        {topics.length > 0 && <TopicTagList maxW="full" />}
        <List.Root id={helperId} ps={4} gap={1} color="fg.muted" textStyle="sm">
          <List.Item>{t('generator.maxTopics', { limit: MAX_TOPIC_ADDITION })}</List.Item>
          <List.Item>{t('generator.randomTopics')}</List.Item>
        </List.Root>
      </FormProvider>
      {data && submittedTopics && (
        <RandomSentenceList
          data={data}
          query={submittedTopics}
          sentence={sentence}
          onUseSentence={onUseSentence}
        />
      )}
    </Stack>
  );
}
