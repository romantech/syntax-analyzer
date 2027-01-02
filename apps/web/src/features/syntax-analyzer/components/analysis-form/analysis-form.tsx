import {
  Box,
  Button,
  Collapsible,
  Field,
  HStack,
  IconButton,
  List,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react';
import { ChevronDown, X } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { MAX_ANALYSIS_TOKENS } from 'syntax-analyzer-shared/analysis-limits.js';

import { ConfirmModal, Tooltip } from '@/base';
import {
  MAX_SENTENCE_LENGTH,
  RandomSentenceForm,
  UsageLimitMessage,
  useAnalysisForm,
} from '@/features/syntax-analyzer';
import { tokenizeAnalysisSentence } from '@/features/syntax-analyzer/helpers/tokenize-analysis-sentence';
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
    clearSentence,
    closeConfirmation,
    confirmation,
    control,
    isPending,
    isQuotaError,
    isQuotaPending,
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
  const tokenCount = sentence.trim() ? tokenizeAnalysisSentence(sentence).length : 0;
  const exceedsTokenLimit = tokenCount > MAX_ANALYSIS_TOKENS;
  const confirmCopy =
    confirmation?.action === 'replace'
      ? {
          header: t('analyzer.replaceTitle'),
          body: (
            <Stack gap={2.5}>
              <Text>{t('analyzer.replaceBody')}</Text>
              <Text
                lang="en"
                px={3}
                py={2}
                bg="bg.subtle"
                borderWidth={1}
                borderColor="border"
                borderRadius="md"
                fontSize="sm"
                lineClamp={3}
              >
                {confirmation.sentence}
              </Text>
            </Stack>
          ),
          label: t('generator.useSentence'),
        }
      : {
          header: t('analyzer.confirmTitle'),
          body:
            remainingCount !== undefined
              ? t('analyzer.confirmBodyWithQuota', {
                  remaining: remainingCount,
                  next: Math.max(0, remainingCount - 1),
                })
              : t('analyzer.confirmBody'),
          label: t('analyzer.analyze'),
        };

  return (
    <Collapsible.Root defaultOpen={defaultGeneratorOpen} lazyMount>
      <Stack containerType="inline-size" as="form" onSubmit={onSubmit} gap={4}>
        <Field.Root invalid={!!errors.sentence} disabled={isPending}>
          <Box w="full" position="relative">
            <Textarea
              {...sentenceField}
              onChange={(event) => {
                if (errors.sentence?.type === 'manual') clearErrors('sentence');
                void sentenceField.onChange(event);
              }}
              onKeyDown={(event) => {
                if (
                  !event.nativeEvent.isComposing &&
                  (event.metaKey || event.ctrlKey) &&
                  event.key === 'Enter' &&
                  canAnalyze &&
                  !isPending
                ) {
                  event.preventDefault();
                  void onSubmit();
                }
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
            {sentence.length > 0 && !isPending && (
              <Tooltip label={t('analyzer.clearSentence')}>
                <IconButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  position="absolute"
                  insetStart={1}
                  insetBlockEnd={0.5}
                  minW={{ base: '2.75rem', lg: 8 }}
                  minH={{ base: '2.75rem', lg: 8 }}
                  color="fg.muted"
                  _hover={{ color: 'fg', bg: 'bg.muted' }}
                  aria-label={t('analyzer.clearSentence')}
                  onClick={clearSentence}
                >
                  <X aria-hidden />
                </IconButton>
              </Tooltip>
            )}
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
          {exceedsTokenLimit && !errors.sentence && (
            <Text role="status" fontSize="sm" color="fg.error">
              {t('analyzer.tokenLimitHint', { count: tokenCount, limit: MAX_ANALYSIS_TOKENS })}
            </Text>
          )}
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
        {isQuotaError && (
          <Text fontSize="sm" color="fg.muted">
            {t('analyzer.quotaUnavailableHint')}
          </Text>
        )}
        {remainingCount === 0 && <UsageLimitMessage feature="analysis" />}
        <HStack
          flexWrap="wrap"
          gap={2}
          css={{ '@container (width < 31rem)': { '& button': { fontSize: 'sm', px: 2 } } }}
        >
          <Collapsible.Trigger asChild>
            <Button
              type="button"
              maxW="full"
              h="auto"
              minH={11}
              whiteSpace="normal"
              textAlign="start"
              variant="ghost"
              aria-label={t('generator.heading')}
              px={2}
              gap={1}
              css={{ '@container (width < 21rem)': { flexGrow: 1, justifyContent: 'start' } }}
            >
              <Collapsible.Indicator
                aria-hidden
                transition="rotate 160ms ease-out"
                _motionReduce={{ transition: 'none' }}
                _open={{ rotate: '180deg' }}
              >
                <ChevronDown />
              </Collapsible.Indicator>
              <Box as="span" css={{ '@container (width < 31rem)': { display: 'none' } }}>
                {t('generator.heading')}
              </Box>
              <Box as="span" css={{ '@container (width >= 31rem)': { display: 'none' } }}>
                {t('generator.shortHeading')}
              </Box>
            </Button>
          </Collapsible.Trigger>
          <HStack ms="auto" gap={2} flexWrap="wrap" justify="end">
            <Tooltip label={t('analyzer.addToListTooltip')}>
              <Button type="button" minH={11} variant="outline" onClick={onAddSentence}>
                {t('analyzer.addToList')}
              </Button>
            </Tooltip>
            <Button
              type="submit"
              minW={11}
              minH={11}
              variant="solid"
              colorPalette="teal"
              px={6}
              bg="teal.solid"
              color="teal.contrast"
              _light={{
                _hover: { bg: 'color-mix(in srgb, {colors.teal.action} 80%, {colors.teal.700})' },
              }}
              _dark={{ _hover: { bg: 'teal.400' } }}
              aria-busy={isQuotaPending || isPending}
              disabled={!canAnalyze || isPending}
            >
              {t('analyzer.analyze')}
            </Button>
          </HStack>
        </HStack>
      </Stack>
      <Collapsible.Content>
        <RandomSentenceForm
          mt={3}
          p={{ base: 3, md: 5 }}
          bg="bg.subtle"
          borderWidth={1}
          borderColor="border"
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
