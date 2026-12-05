import {
  Box,
  Button,
  Collapsible,
  Field,
  Flex,
  HStack,
  Skeleton,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FiChevronDown } from 'react-icons/fi';

import { ConfirmModal } from '@/base';
import {
  MAX_SENTENCE_LENGTH,
  RandomSentenceForm,
  UsageLimitMessage,
  useAnalysisForm,
} from '@/features/syntax-analyzer';
import { translateValidationMessage } from '@/features/syntax-analyzer/schemes/validation-messages';

interface AnalysisFormProps {
  defaultGeneratorOpen: boolean;
  onSentenceAdded: () => void;
}

export default function AnalysisForm({ defaultGeneratorOpen, onSentenceAdded }: AnalysisFormProps) {
  const { t } = useTranslation();
  const {
    clearErrors,
    closeConfirmation,
    confirmation,
    control,
    isPending,
    onAddSentence,
    onConfirm,
    onSubmit,
    onUseSentence,
    register,
    remainingCount,
    formState: { errors },
  } = useAnalysisForm(onSentenceAdded);
  const sentence = useWatch({ control, name: 'sentence' });
  const sentenceField = register('sentence');
  const confirmCopy = {
    analyze: {
      header: t('analyzer.confirmTitle'),
      body: t('analyzer.confirmBody'),
      label: t('analyzer.analyze'),
    },
    add: {
      header: t('editor.addTitle'),
      body: t('editor.addConfirm'),
      label: t('editor.add'),
    },
    replace: {
      header: t('analyzer.replaceTitle'),
      body: t('analyzer.replaceBody'),
      label: t('generator.useSentence'),
    },
  }[confirmation?.action ?? 'analyze'];

  return (
    <Collapsible.Root defaultOpen={defaultGeneratorOpen} lazyMount>
      <Stack as="form" onSubmit={onSubmit} gap={4}>
        <Field.Root invalid={!!errors.sentence} disabled={isPending}>
          <Field.Label>{t('analyzer.sentence')}</Field.Label>
          <Box w="full" position="relative">
            <Textarea
              {...sentenceField}
              onChange={(event) => {
                if (errors.sentence?.type === 'manual') clearErrors('sentence');
                void sentenceField.onChange(event);
              }}
              lang="en"
              minH="8rem"
              resize="none"
              bg="bg.subtle"
              px={4}
              pt={3}
              pb={10}
              fontSize={{ base: 'md', md: 'lg' }}
              lineHeight="base"
              placeholder={t('analyzer.enterSentence')}
            />
            <Text
              as="span"
              position="absolute"
              insetEnd={3}
              bottom={2}
              pointerEvents="none"
              color={sentence.length > MAX_SENTENCE_LENGTH ? 'fg.error' : 'fg.muted'}
              fontVariantNumeric="tabular-nums"
              fontSize="sm"
              aria-hidden
            >
              {sentence.length} / {MAX_SENTENCE_LENGTH}
            </Text>
          </Box>
          <Field.ErrorText aria-live="polite">
            {errors.sentence?.message && translateValidationMessage(t, errors.sentence.message)}
          </Field.ErrorText>
          <Field.HelperText>{t('analyzer.contractions')}</Field.HelperText>
        </Field.Root>
        {remainingCount === 0 && <UsageLimitMessage />}
        <Flex gap={3} flexWrap="wrap" align="center" justify="space-between">
          <Collapsible.Trigger asChild>
            <Button type="button" minH={11} variant="outline">
              <Collapsible.Indicator aria-hidden _open={{ rotate: '180deg' }}>
                <FiChevronDown />
              </Collapsible.Indicator>
              {t('generator.heading')}
            </Button>
          </Collapsible.Trigger>
          <HStack flexWrap="wrap" justify="end" ms="auto">
            <Button type="button" minH={11} variant="outline" onClick={onAddSentence}>
              {t('analyzer.addToList')}
            </Button>
            <Button
              type="submit"
              minH={11}
              variant="solid"
              colorPalette="teal"
              px={6}
              _light={{
                bg: 'teal.action',
                color: 'white',
                _hover: { bg: 'color-mix(in srgb, {colors.teal.action} 80%, {colors.teal.700})' },
              }}
              _dark={{ bg: 'teal.accent', color: 'teal.950', _hover: { bg: 'teal.400' } }}
              disabled={remainingCount === 0 || isPending}
            >
              {t('analyzer.analyze')}
            </Button>
          </HStack>
        </Flex>
      </Stack>
      <Collapsible.Content>
        <RandomSentenceForm
          mt={4}
          p={{ base: 3, md: 5 }}
          bg="bg.subtle"
          borderRadius="md"
          sentence={sentence}
          onUseSentence={onUseSentence}
        />
      </Collapsible.Content>
      <ConfirmModal
        isOpen={confirmation !== null}
        onClose={closeConfirmation}
        onConfirm={onConfirm}
        headerContent={confirmCopy.header}
        bodyContent={confirmCopy.body}
        confirmLabel={confirmCopy.label}
      />
    </Collapsible.Root>
  );
}

AnalysisForm.Skeleton = () => <Skeleton h="13rem" borderRadius="md" />;
