import { Button, Field, HStack, Input, type StackProps } from '@chakra-ui/react';
import type { SubmitEventHandler } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ValidationError } from 'yup';
import {
  addTopicSchema,
  MAX_TOPIC_ADDITION,
  MAX_TOPIC_LENGTH,
  type RandomSentenceFormValues,
  SENTENCE_CONTROL_HEIGHT,
} from '@/features/syntax-analyzer';
import { translateValidationMessage } from '@/features/syntax-analyzer/schemes/validation-messages';

interface AddTopicFormProps extends StackProps {
  disabled?: boolean;
  describedBy?: string;
}

export default function AddTopicForm({
  disabled = false,
  describedBy,
  ...stackProps
}: AddTopicFormProps) {
  const { t } = useTranslation();
  const { control, register, clearErrors, getValues, setValue, resetField, setError, formState } =
    useFormContext<RandomSentenceFormValues>();
  const topics = useWatch({ control, name: 'topics' });
  const isLimitReached = topics.length >= MAX_TOPIC_ADDITION;
  const isDisabled = disabled || isLimitReached;
  const keywordField = register('keyword');

  const onAddTopic: SubmitEventHandler = (event) => {
    event.preventDefault();
    if (isDisabled) return;
    const [keyword, currentTopics] = getValues(['keyword', 'topics']);

    try {
      const { topics: nextTopics } = addTopicSchema.validateSync(
        { keyword, topics: [...currentTopics, keyword] },
        { abortEarly: false },
      );
      setValue('topics', nextTopics);
      resetField('keyword');
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      setError('keyword', { type: 'manual', message: error.errors[0] });
    }
  };

  const { errors } = formState;

  return (
    <HStack as="form" align="start" onSubmit={onAddTopic} {...stackProps}>
      <Field.Root minW={0} invalid={!!errors.keyword} disabled={isDisabled}>
        <Input
          {...keywordField}
          onChange={async (event) => {
            await keywordField.onChange(event);
            if (errors.keyword) clearErrors('keyword');
          }}
          h={SENTENCE_CONTROL_HEIGHT}
          px={3}
          _light={{ bg: 'bg' }}
          maxLength={MAX_TOPIC_LENGTH}
          aria-label={t('generator.keywordOptional')}
          aria-describedby={describedBy}
          placeholder={
            isLimitReached
              ? t('generator.topicLimitReached', { limit: MAX_TOPIC_ADDITION })
              : t('generator.keywordOptional')
          }
          _placeholder={{ fontSize: { base: 'sm', md: 'md' } }}
          enterKeyHint="done"
          disabled={isDisabled}
        />
        <Field.ErrorText aria-live="polite">
          {errors.keyword?.message && translateValidationMessage(t, errors.keyword.message)}
        </Field.ErrorText>
      </Field.Root>
      <Button
        flexShrink={0}
        h={SENTENCE_CONTROL_HEIGHT}
        fontSize="md"
        type="submit"
        disabled={isDisabled}
      >
        {t('generator.addTopic')}
      </Button>
    </HStack>
  );
}
