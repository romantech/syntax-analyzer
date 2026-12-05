import { HStack, Input, List, Stack, type StackProps } from '@chakra-ui/react';
import { Suspense } from 'react';
import { FormProvider, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  AddTopicForm,
  GenerateButton,
  MAX_TOPIC_ADDITION,
  RandomSentenceList,
  SentenceCountPicker,
  TopicTagList,
  useRandomSentenceForm,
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
  const { methods, isFetching, data, sentenceCount, generateSentences } = useRandomSentenceForm();
  const { control, register } = methods;
  const topics = useWatch({ control, name: 'topics' });

  return (
    <Stack gap={3} {...stackProps}>
      <FormProvider {...methods}>
        <HStack flexWrap="wrap" align="start" gap={2}>
          <AddTopicForm flex="1 1 14rem" minW={0} />
          <HStack flexWrap="wrap" align="start" maxW="full">
            <SentenceCountPicker />
            <Suspense fallback={<GenerateButton.Skeleton />}>
              <GenerateButton
                sentenceCount={sentenceCount}
                onClick={generateSentences}
                loading={isFetching}
              />
            </Suspense>
          </HStack>
          <Input {...register('topics')} hidden />
        </HStack>
        {topics.length > 0 && <TopicTagList maxW="full" />}
        <List.Root ps={4} gap={1} color="fg.muted" textStyle="sm">
          <List.Item>{t('generator.maxTopics', { limit: MAX_TOPIC_ADDITION })}</List.Item>
          <List.Item>{t('generator.randomTopics')}</List.Item>
        </List.Root>
      </FormProvider>
      {data && !isFetching && (
        <RandomSentenceList
          data={data}
          query={topics}
          sentence={sentence}
          onUseSentence={onUseSentence}
        />
      )}
    </Stack>
  );
}
