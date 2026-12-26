import { Accordion, Box, Button, Flex, Icon, Tabs, Text } from '@chakra-ui/react';
import { ChevronDown, Languages } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UsageLimitMessage, useRemainingCountQuery } from '@/features/syntax-analyzer';
import { hasExplanationDetails } from '@/features/syntax-analyzer/api/explanation-storage';
import {
  type Explanation,
  type ExplanationItem,
  useExplanation,
} from '@/features/syntax-analyzer/api/get-explanation';
import { useQuotaPrompt } from '@/features/syntax-analyzer/components/quota-sharing';
import type { TAnalysis } from '@/features/syntax-editor/types/analysis';
import { getActiveLanguage } from '@/i18n';

type Highlight = (indices: number[]) => void;

export default function SentenceExplanation({
  analysis,
  canRequest,
  onHighlight,
}: {
  analysis: TAnalysis;
  canRequest: boolean;
  onHighlight: Highlight;
}) {
  const { t, i18n } = useTranslation();
  const prompt = useQuotaPrompt();
  const contentId = useId();
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(true);
  const { data, saved, request } = useExplanation(analysis, getActiveLanguage(i18n));
  const maskContent = analysis.source === 'user';
  const hasDetails = data && hasExplanationDetails(data);
  const counts = useRemainingCountQuery({
    enabled: canRequest && saved.isSuccess && (!data || request.isSuccess),
  });
  const remaining = counts.data?.explanation;
  const isFetching = saved.isFetching || request.isFetching;
  const exhausted = !data && !saved.isError && remaining === 0;
  const failed = !data && (saved.isError || request.isError || counts.isError);
  if (!data && (!canRequest || saved.isPending)) return null;
  // Older API deployments do not yet support explanations.
  if (!data && !saved.isError && counts.data && remaining === undefined) return null;

  const toggle = async () => {
    if (data) {
      setOpen(!open);
      return;
    }
    // Check for results saved in another tab before spending a credit.
    const latest = await saved.refetch();
    if (latest.isError) return;
    if (latest.data) {
      setOpen(true);
      return;
    }
    if (!remaining) return;
    const result = await request.refetch();
    if (result.isSuccess) {
      setOpen(true);
      prompt('explanation');
    } else if (result.isError) void counts.refetch();
  };

  return (
    <Box
      data-sentence-explanation=""
      pt={2}
      borderTopWidth={1}
      whiteSpace="normal"
      overflowWrap="anywhere"
    >
      <Flex align="center" justify="space-between" flexWrap="wrap" gapX={2}>
        <Button
          variant="plain"
          minH={11}
          color="teal.fg"
          aria-expanded={open}
          aria-controls={contentId}
          disabled={!data && (saved.isFetching || saved.isError || !remaining)}
          loading={request.isFetching}
          loadingText={t('explanation.loading')}
          onClick={toggle}
        >
          <Icon as={Languages} boxSize={5} aria-hidden />
          {open ? t('explanation.translation') : t('explanation.open')}
          <Icon
            as={ChevronDown}
            boxSize={4}
            transform={open ? 'rotate(180deg)' : undefined}
            aria-hidden
          />
        </Button>
        {open && hasDetails && (
          <Button
            variant="plain"
            minH={11}
            fontSize="sm"
            color="fg.muted"
            aria-controls={`${contentId}-details`}
            aria-expanded={details}
            onClick={() => setDetails(!details)}
          >
            {details ? t('explanation.collapse') : t('explanation.expand')}
            <Icon
              as={ChevronDown}
              boxSize={4}
              transform={details ? 'rotate(180deg)' : undefined}
              aria-hidden
            />
          </Button>
        )}
        {(!data || request.isSuccess) && !saved.isError && remaining !== undefined && (
          <Text role="status" fontSize="sm" color="fg.muted">
            {t('explanation.remaining', { remaining })}
          </Text>
        )}
      </Flex>
      {exhausted ? (
        <UsageLimitMessage feature="explanation" />
      ) : (
        failed &&
        !isFetching && (
          <Flex align="center" gap={2} flexWrap="wrap">
            <Text role="alert" fontSize="sm" color="fg.error">
              {saved.isError
                ? t('explanation.readError')
                : counts.isError
                  ? t('analyzer.quotaError')
                  : t('common.requestError')}
            </Text>
            <Button
              size="sm"
              minH={11}
              variant="ghost"
              onClick={() => {
                if (saved.isError) void saved.refetch();
                else if (counts.isError) void counts.refetch();
                else void toggle();
              }}
            >
              {t('common.tryAgain')}
            </Button>
          </Flex>
        )
      )}
      {data && request.isSuccess && remaining === 0 && (
        <UsageLimitMessage feature="explanation" result />
      )}
      <Box id={contentId} hidden={!open}>
        {open && data && (
          <>
            <Text
              fontSize={{ base: 'lg', lg: 'xl' }}
              fontWeight="medium"
              data-ph-mask={maskContent ? '' : undefined}
            >
              {data.translation}
            </Text>
            <Box id={`${contentId}-details`} hidden={!details}>
              {hasDetails && details && (
                <ExplanationDetails
                  data={data}
                  maskContent={maskContent}
                  onHighlight={onHighlight}
                />
              )}
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}

function ExplanationDetails({
  data,
  maskContent,
  onHighlight,
}: {
  data: Explanation;
  maskContent: boolean;
  onHighlight: Highlight;
}) {
  const { t } = useTranslation();
  const groups = [
    { key: 'words', label: t('explanation.words'), items: data.words },
    { key: 'expressions', label: t('explanation.expressions'), items: data.expressions },
    { key: 'grammar', label: t('explanation.grammar'), items: data.grammar },
  ].filter((group) => group.items.length);
  const [active, setActive] = useState<ExplanationItem | undefined>(groups[0].items[0]);
  useEffect(() => {
    onHighlight(active?.indices ?? []);
    return () => onHighlight([]);
  }, [active, onHighlight]);

  return (
    <Tabs.Root
      mt={3}
      colorPalette="teal"
      defaultValue={groups[0].key}
      onValueChange={({ value }) =>
        setActive(groups.find((group) => group.key === value)?.items[0])
      }
    >
      <Tabs.List gap={{ base: 3, lg: 5 }} flexWrap="wrap">
        {groups.map(({ key, label, items }) => (
          <Tabs.Trigger
            key={key}
            value={key}
            minH={11}
            px={1}
            gap={1.5}
            _selected={{ color: 'teal.fg', fontWeight: 'semibold' }}
          >
            {label}
            <Text as="span" fontSize="xs">
              {items.length}
            </Text>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {groups.map(({ key, items }) => (
        <Tabs.Content key={key} value={key} pt={0}>
          <Accordion.Root
            collapsible
            data-ph-mask={maskContent ? '' : undefined}
            value={active && items.includes(active) ? [String(items.indexOf(active))] : []}
            onValueChange={({ value }) =>
              setActive(value.length ? items[Number(value[0])] : undefined)
            }
          >
            {items.map((item, index) => (
              <Accordion.Item
                key={`${item.term}-${item.indices.join(',')}`}
                value={String(index)}
                _open={{ bg: 'teal.subtle' }}
                _first={{ borderTopWidth: 0 }}
              >
                <Accordion.ItemTrigger py={3} px={3} gap={3}>
                  <Flex
                    as="span"
                    flex={1}
                    minW={0}
                    direction={{ base: 'column', lg: 'row' }}
                    align={{ lg: 'center' }}
                    gap={{ base: 1, lg: 4 }}
                  >
                    <Flex as="span" align="center" minW="30%" gap={2} flexWrap="wrap">
                      <Text
                        as="span"
                        fontSize="lg"
                        fontWeight="semibold"
                        color={active === item ? 'teal.fg' : undefined}
                        lang={key === 'grammar' ? undefined : 'en'}
                      >
                        {item.term}
                      </Text>
                      {key === 'words' && item.ipa && (
                        <Text
                          as="span"
                          lang="en-US"
                          fontSize="sm"
                          fontWeight="normal"
                          color="fg.muted"
                        >
                          {item.ipa}
                        </Text>
                      )}
                      {item.partOfSpeech && (
                        <Text
                          as="span"
                          px={1.5}
                          py={0.5}
                          borderRadius="sm"
                          fontSize="xs"
                          bg="bg.muted"
                          color="fg.muted"
                        >
                          {item.partOfSpeech}
                        </Text>
                      )}
                    </Flex>
                    <Text as="span">{item.meaning}</Text>
                  </Flex>
                  <Accordion.ItemIndicator />
                </Accordion.ItemTrigger>
                <Accordion.ItemContent>
                  <Accordion.ItemBody pt={0} pb={4} px={3} fontSize="sm" lineHeight="tall">
                    {item.detail}
                    {item.example && (
                      <Text
                        lang="en"
                        mt={2}
                        ps={3}
                        borderInlineStartWidth={2}
                        borderColor="teal.accent"
                        fontSize="md"
                      >
                        {item.example}
                      </Text>
                    )}
                  </Accordion.ItemBody>
                </Accordion.ItemContent>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
