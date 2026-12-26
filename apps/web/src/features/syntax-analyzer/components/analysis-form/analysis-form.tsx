import {
  Box,
  Button,
  Collapsible,
  Field,
  Flex,
  HStack,
  List,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react';
import { ChevronDown } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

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
    analysisError,
    canAnalyze,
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
    submittedDraft,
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
          <Box w="full" position="relative">
            <Textarea
              {...sentenceField}
              onChange={(event) => {
                if (errors.sentence?.type === 'manual') clearErrors('sentence');
                void sentenceField.onChange(event);
              }}
              lang="en"
              display="block"
              minH="8rem"
              resize="none"
              bg="bg.subtle"
              px={4}
              pt={3}
              pb={11}
              fontSize={{ base: 'md', md: 'lg' }}
              _placeholder={{ fontSize: { base: 'sm', md: 'md' } }}
              lineHeight="base"
              aria-label={t('analyzer.sentence')}
              placeholder={t('analyzer.enterSentence')}
            />
            <Text
              as="span"
              position="absolute"
              insetEnd={3}
              insetBlockEnd={3}
              pointerEvents="none"
              color={sentence.length > MAX_SENTENCE_LENGTH ? 'fg.error' : 'fg.muted'}
              fontVariantNumeric="tabular-nums"
              fontSize="sm"
              lineHeight="1"
              aria-hidden
            >
              {sentence.length} / {MAX_SENTENCE_LENGTH}
            </Text>
          </Box>
          <Field.ErrorText aria-live="polite">
            {errors.sentence?.message && translateValidationMessage(t, errors.sentence.message)}
          </Field.ErrorText>
          <Field.HelperText asChild>
            <List.Root ps={4} gap={1} textStyle="sm">
              <List.Item>{t('analyzer.contractions')}</List.Item>
              <List.Item>{t('analyzer.allowedCharacters')}</List.Item>
            </List.Root>
          </Field.HelperText>
        </Field.Root>
        {analysisError && sentence === submittedDraft && canAnalyze && (
          <Text role="alert" fontSize="sm" color="fg.error">
            {!analysisError.response
              ? t('analyzer.networkError')
              : analysisError.response.status >= 500
                ? t('analyzer.serverError')
                : t('analyzer.requestError')}
          </Text>
        )}
        {remainingCount === 0 && <UsageLimitMessage feature="analysis" />}
        <Flex mt={2} gap={3} flexWrap="wrap" align="center" justify="space-between">
          <Collapsible.Trigger asChild>
            <Button type="button" minH={11} variant="outline">
              <Collapsible.Indicator
                aria-hidden
                transition="rotate 160ms ease-out"
                _motionReduce={{ transition: 'none' }}
                _open={{ rotate: '180deg' }}
              >
                <ChevronDown />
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
              disabled={!canAnalyze || isPending}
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
