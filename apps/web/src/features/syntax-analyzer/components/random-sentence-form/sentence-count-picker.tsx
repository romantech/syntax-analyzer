import { Group, IconButton, NumberInput } from '@chakra-ui/react';
import { Minus, Plus } from 'lucide-react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Tooltip } from '@/base';
import {
  DEFAULT_PICKER_COUNT,
  MAX_PICKER_SENTENCE,
  MIN_PICKER_SENTENCE,
  type RandomSentenceFormValues,
  SENTENCE_CONTROL_HEIGHT,
} from '@/features/syntax-analyzer';

interface SentenceCountPickerProps {
  disabled?: boolean;
}

export default function SentenceCountPicker({ disabled = false }: SentenceCountPickerProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<RandomSentenceFormValues>();

  return (
    <Controller
      name="sent_count"
      control={control}
      render={({ field }) => (
        <NumberInput.Root
          asChild
          name={field.name}
          disabled={disabled}
          value={Number.isNaN(field.value) ? '' : String(field.value)}
          onValueChange={({ value, valueAsNumber }) =>
            field.onChange(value === '' ? NaN : valueAsNumber)
          }
          min={MIN_PICKER_SENTENCE}
          max={MAX_PICKER_SENTENCE}
        >
          <Group attached flexShrink={0} h={SENTENCE_CONTROL_HEIGHT}>
            <Tooltip label={t('generator.decreaseCount')}>
              <NumberInput.DecrementTrigger asChild>
                <IconButton
                  aria-label={t('generator.decreaseCount')}
                  variant="outline"
                  size="sm"
                  minW={{ base: '2.75rem', lg: 9 }}
                  h="full"
                  borderColor="border"
                  disabled={disabled}
                >
                  <Minus aria-hidden />
                </IconButton>
              </NumberInput.DecrementTrigger>
            </Tooltip>
            <NumberInput.Input
              ref={field.ref}
              onBlur={() => {
                if (!Number.isFinite(field.value)) {
                  field.onChange(DEFAULT_PICKER_COUNT);
                } else {
                  field.onChange(
                    Math.min(
                      MAX_PICKER_SENTENCE,
                      Math.max(MIN_PICKER_SENTENCE, Math.trunc(field.value)),
                    ),
                  );
                }
                field.onBlur();
              }}
              aria-label={t('generator.count')}
              placeholder={String(DEFAULT_PICKER_COUNT)}
              w={{ base: 11, lg: 10 }}
              h="full"
              px={0}
              _light={{ bg: 'bg' }}
              textAlign="center"
              lineHeight="base"
              disabled={disabled}
            />
            <Tooltip label={t('generator.increaseCount')}>
              <NumberInput.IncrementTrigger asChild>
                <IconButton
                  aria-label={t('generator.increaseCount')}
                  variant="outline"
                  size="sm"
                  minW={{ base: '2.75rem', lg: 9 }}
                  h="full"
                  borderColor="border"
                  borderEndRadius="md"
                  disabled={disabled}
                >
                  <Plus aria-hidden />
                </IconButton>
              </NumberInput.IncrementTrigger>
            </Tooltip>
          </Group>
        </NumberInput.Root>
      )}
    />
  );
}
