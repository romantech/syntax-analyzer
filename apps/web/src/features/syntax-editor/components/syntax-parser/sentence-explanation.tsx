import { Accordion, Box, Button, Flex, Icon, Tabs, Text } from '@chakra-ui/react';
import { BookOpen, ChevronDown, Languages } from 'lucide-react';
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ElasticIndicator } from '@/base/components/ui/elastic-indicator';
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
import { PronunciationButton } from './pronunciation';

type Highlight = (indices: number[]) => void;

export interface TranslationSnapshot {
  text?: string;
  open: boolean;
}

export default function SentenceExplanation({
  analysis,
  canRequest,
  onHighlight,
  onTranslationStateChange,
  exportAction,
}: {
  analysis: TAnalysis;
  canRequest: boolean;
  onHighlight: Highlight;
  onTranslationStateChange?: (state: TranslationSnapshot) => void;
  exportAction?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const prompt = useQuotaPrompt();
  const contentId = useId();
  const translationId = `${contentId}-translation`;
  const notesId = `${contentId}-notes`;
  const [showTranslation, setShowTranslation] = useState(false);
  const [showNotes, setShowNotes] = useState<'manual' | 'auto' | null>(null);
  const { data, saved, request } = useExplanation(analysis, getActiveLanguage(i18n));
  const isSample = analysis.source === 'sample';
  const maskContent = !isSample;
  const hasDetails = !!data && hasExplanationDetails(data);
  const notesOpen = hasDetails && showNotes !== null;
  const anyOpen = !!data && (showTranslation || notesOpen);
  const counts = useRemainingCountQuery({
    enabled: canRequest && saved.isSuccess && (!data || request.isSuccess),
  });
  const remaining = isSample ? undefined : counts.data?.explanation;
  const isFetching = saved.isFetching || request.isFetching;
  const exhausted = !data && !saved.isError && remaining === 0;
  const failed = !data && (saved.isError || request.isError || counts.isError);

  useEffect(() => {
    onTranslationStateChange?.({
      text: data?.translation,
      open: Boolean(data && showTranslation),
    });
  }, [data, showTranslation, onTranslationStateChange]);

  useEffect(
    () => () => {
      onTranslationStateChange?.({ open: false });
    },
    [onTranslationStateChange],
  );

  const showActions = Boolean(
    data ||
      (canRequest &&
        !saved.isPending &&
        // Older API deployments do not yet support explanations.
        (saved.isError || !counts.data || remaining !== undefined)),
  );
  const showError = failed && !isFetching && (showActions || isSample);
  if (!showActions && !showError && !exportAction) return null;

  const fetchExplanation = async () => {
    // Check for results saved in another tab before spending a credit.
    const latest = await saved.refetch();
    if (latest.isError) return;
    if (latest.data) {
      setShowTranslation(true);
      setShowNotes(hasExplanationDetails(latest.data) ? 'auto' : null);
      return;
    }
    if (!remaining) return;
    const result = await request.refetch();
    if (result.isSuccess) {
      setShowTranslation(true);
      setShowNotes(hasExplanationDetails(result.data) ? 'auto' : null);
      prompt('explanation');
    } else if (result.isError) void counts.refetch();
  };

  const toggleColor = (expanded: boolean) => (expanded ? 'teal.fg' : 'fg');

  return (
    <Box
      data-sentence-explanation=""
      pt={{ base: 1, lg: 2 }}
      borderTopWidth={1}
      whiteSpace="normal"
      overflowWrap="anywhere"
    >
      <Flex
        align="center"
        justify="space-between"
        flexWrap="wrap"
        gapX={{ base: 2, lg: 4 }}
        css={{ '@media (max-width: 22rem)': { '& button': { gap: 1, fontSize: 'sm' } } }}
      >
        {showActions && (
          <Flex align="center" flexWrap="wrap" gapX={{ base: 2, lg: 4 }} order={1}>
            <Button
              variant="plain"
              minH={11}
              color={data ? toggleColor(showTranslation) : 'teal.fg'}
              _hover={data ? { color: 'teal.fg' } : undefined}
              aria-expanded={!!data && showTranslation}
              aria-controls={data ? translationId : contentId}
              disabled={!data && (saved.isFetching || saved.isError || !remaining)}
              loading={!data && request.isFetching}
              loadingText={t('explanation.loading')}
              onClick={data ? () => setShowTranslation(!showTranslation) : fetchExplanation}
            >
              <Icon as={Languages} boxSize={5} aria-hidden />
              {data ? t('explanation.translation') : t('explanation.open')}
              <Icon
                as={ChevronDown}
                boxSize={4}
                transform={data && showTranslation ? 'rotate(180deg)' : 'rotate(0deg)'}
                transition="transform 160ms ease-out"
                _motionReduce={{ transition: 'none' }}
                aria-hidden
              />
            </Button>
            {hasDetails && (
              <Button
                variant="plain"
                minH={11}
                color={toggleColor(notesOpen)}
                _hover={{ color: 'teal.fg' }}
                aria-controls={notesId}
                aria-expanded={notesOpen}
                onClick={() => setShowNotes(notesOpen ? null : 'manual')}
              >
                <Icon as={BookOpen} boxSize={5} aria-hidden />
                {t('explanation.notes')}
                <Icon
                  as={ChevronDown}
                  boxSize={4}
                  transform={notesOpen ? 'rotate(180deg)' : 'rotate(0deg)'}
                  transition="transform 160ms ease-out"
                  _motionReduce={{ transition: 'none' }}
                  aria-hidden
                />
              </Button>
            )}
          </Flex>
        )}
        {showActions &&
          (!data || request.isSuccess) &&
          !saved.isError &&
          remaining !== undefined && (
            <Text
              role="status"
              fontSize="sm"
              color="fg.muted"
              order={{ base: 3, lg: 2 }}
              w={{ base: 'full', lg: 'auto' }}
              mb={{ base: 1, lg: 0 }}
            >
              {t('explanation.remaining', { remaining })}
            </Text>
          )}
        {exportAction && (
          <Flex align="center" ms="auto" order={{ base: 2, lg: 3 }}>
            {exportAction}
          </Flex>
        )}
      </Flex>
      {showActions && exhausted ? (
        <UsageLimitMessage feature="explanation" />
      ) : (
        showError && (
          <Flex align="center" gap={2} flexWrap="wrap">
            <Text role="alert" fontSize="sm" color="fg.error">
              {isSample
                ? t('explanation.sampleReadError')
                : saved.isError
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
                else void fetchExplanation();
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
      <Box id={contentId} hidden={!anyOpen}>
        {data && (
          <>
            <Box id={translationId} hidden={!showTranslation}>
              {showTranslation && (
                <Text
                  fontSize={{ base: 'lg', lg: 'xl' }}
                  fontWeight="medium"
                  data-ph-mask={maskContent ? '' : undefined}
                >
                  {data.translation}
                </Text>
              )}
            </Box>
            {hasDetails && (
              <Box id={notesId} hidden={!notesOpen}>
                {notesOpen && (
                  <ExplanationDetails
                    data={data}
                    maskContent={maskContent}
                    hasTranslation={showTranslation}
                    revealWord={showNotes === 'manual'}
                    onHighlight={onHighlight}
                  />
                )}
              </Box>
            )}
          </>
        )}
      </Box>
    </Box>
  );
}

function revealFirstWord(word: HTMLDivElement | null) {
  const region = word?.closest<HTMLElement>('[data-sentence-scroll]');
  if (!word || !region) return;
  const overflow = word.getBoundingClientRect().bottom - region.getBoundingClientRect().bottom;
  if (overflow > 0) region.scrollTop += overflow + 4;
}

function ExplanationDetails({
  data,
  maskContent,
  hasTranslation,
  revealWord,
  onHighlight,
}: {
  data: Explanation;
  maskContent: boolean;
  hasTranslation: boolean;
  revealWord: boolean;
  onHighlight: Highlight;
}) {
  const { t } = useTranslation();
  const groups = [
    { key: 'words', label: t('explanation.words'), items: data.words },
    { key: 'expressions', label: t('explanation.expressions'), items: data.expressions },
    { key: 'grammar', label: t('explanation.grammar'), items: data.grammar },
  ].filter((group) => group.items.length);
  const [active, setActive] = useState<ExplanationItem | undefined>(groups[0].items[0]);
  const rootRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef<{
    region: HTMLElement;
    target: number;
    reserved: number;
    release: () => void;
  } | null>(null);
  const releaseHeight = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => releaseHeight.current?.(), []);

  useLayoutEffect(() => {
    const scroll = pendingScroll.current;
    pendingScroll.current = null;
    const root = rootRef.current;
    const tabs = tabsRef.current;
    const body = bodyRef.current;
    const content = body?.parentElement;
    const item = content?.parentElement;
    const panel = content?.closest<HTMLElement>('[role="tabpanel"]');
    if (!active || !scroll || !root || !tabs || !body || !content || !item || !panel) {
      scroll?.release();
      return;
    }
    const { region, target, release } = scroll;
    let minHeight = scroll.reserved;
    let settled = false;
    let cancelled = false;
    let frame = 0;

    const computeScroll = () => {
      const { top, bottom, height } = tabs.getBoundingClientRect();
      const bodyRect = body.getBoundingClientRect();
      const itemHeight = bodyRect.bottom - item.getBoundingClientRect().top;
      // Keep the tabs in view unless the first item needs the extra space to fit.
      const start =
        itemHeight <= region.clientHeight && itemHeight + height > region.clientHeight
          ? bottom
          : top;
      const limit = region.scrollTop + start - region.getBoundingClientRect().top;
      return {
        bodyHeight: bodyRect.height,
        tabsHeight: height,
        targetTop: Math.min(target, limit),
      };
    };

    // The accordion opens from zero height, and the outgoing tab panel hides on a rAF.
    // Keep aligning until the panel swap and enter animation have both settled.
    const align = () => {
      if (cancelled || panel.hidden) return;
      const contentHeight = content.getBoundingClientRect().height;
      const { bodyHeight, tabsHeight, targetTop } = computeScroll();
      const hasSiblingOpen = Array.from(
        root.querySelectorAll<HTMLElement>('[role="tabpanel"]'),
      ).some((other) => other !== panel && !other.hidden);
      if (minHeight > 0 && bodyHeight > 0 && !hasSiblingOpen) {
        const finalHeight =
          tabsHeight +
          panel.getBoundingClientRect().height +
          Math.max(0, bodyHeight - contentHeight);
        if (finalHeight < minHeight - 0.5) {
          minHeight = finalHeight;
          if (releaseHeight.current === release) {
            root.style.minHeight = minHeight > 0 ? `${minHeight}px` : '';
          }
        }
      }
      if (!contentHeight) return;
      region.scrollTop = targetTop;

      const animating = content
        .getAnimations()
        .some((animation) => animation.playState === 'running');
      if (settled && !hasSiblingOpen && !animating && contentHeight >= bodyHeight - 0.5) {
        release();
        region.scrollTop = computeScroll().targetTop;
        stop();
      }
    };

    const cancel = () => {
      cancelled = true;
      release();
      stop();
    };

    const onAnimationDone = (event: AnimationEvent) => {
      if (event.target === content) align();
    };

    const observer = new ResizeObserver(() => align());
    const stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(fallback);
      observer.disconnect();
      content.removeEventListener('animationend', onAnimationDone);
      content.removeEventListener('animationcancel', onAnimationDone);
      region.removeEventListener('wheel', cancel);
      region.removeEventListener('touchmove', cancel);
    };

    // Wait two frames so Zag's presence unmount and collapsible size measurement start any
    // enter animation before we allow disconnecting.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        settled = true;
        align();
      });
    });
    const fallback = window.setTimeout(() => {
      settled = true;
      align();
      release();
      stop();
    }, 1000);

    observer.observe(content);
    observer.observe(root);
    content.addEventListener('animationend', onAnimationDone);
    content.addEventListener('animationcancel', onAnimationDone);
    region.addEventListener('wheel', cancel, { passive: true });
    region.addEventListener('touchmove', cancel, { passive: true });
    return () => {
      release();
      stop();
    };
  }, [active]);

  useEffect(() => {
    onHighlight(active?.indices ?? []);
    return () => onHighlight([]);
  }, [active, onHighlight]);

  return (
    <Tabs.Root
      ref={rootRef}
      mt={hasTranslation ? 3 : 0}
      colorPalette="teal"
      defaultValue={groups[0].key}
      onValueChange={({ value }) => {
        const region = tabsRef.current?.closest<HTMLElement>('[data-sentence-scroll]');
        if (region) {
          const remaining = region.scrollHeight - region.clientHeight - region.scrollTop;
          const atBottom = remaining <= 1;
          const reservation = rootRef.current
            ? reserveRegionHeight(rootRef.current, region, remaining, releaseHeight)
            : { reserved: 0, release: () => {} };
          pendingScroll.current = {
            region,
            target: atBottom ? Infinity : region.scrollTop,
            ...reservation,
          };
        } else if (rootRef.current) {
          releaseHeight.current = reservePageHeight(rootRef.current, releaseHeight.current);
        }
        setActive(groups.find((group) => group.key === value)?.items[0]);
      }}
    >
      <Tabs.List ref={tabsRef} gap={{ base: 3, lg: 5 }} flexWrap="wrap">
        {groups.map(({ key, label, items }) => (
          <Tabs.Trigger
            key={key}
            value={key}
            data-indicator-value={key}
            transition="color 150ms"
            _motionReduce={{ transition: 'none' }}
            css={{ '&[aria-selected=true]::before': { display: 'none' } }}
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
        <Tabs.Context>{({ value }) => <ElasticIndicator value={value} underline />}</Tabs.Context>
      </Tabs.List>
      {groups.map(({ key, items }) => (
        <Tabs.Content key={key} value={key} pt={0}>
          <Accordion.Root
            collapsible
            data-ph-mask={maskContent ? '' : undefined}
            value={active && items.includes(active) ? [String(items.indexOf(active))] : []}
            onValueChange={({ value }) => {
              releaseHeight.current?.();
              setActive(value.length ? items[Number(value[0])] : undefined);
            }}
          >
            {items.map((item, index) => (
              <Accordion.Item
                key={`${item.term}-${item.indices.join(',')}`}
                value={String(index)}
                css={{ '--explanation-accent': 'colors.teal.accent' }}
                _open={{
                  bg: {
                    base: 'teal.subtle',
                    _dark: 'color-mix(in srgb, var(--explanation-accent) 6%, transparent)',
                  },
                }}
                _first={{ borderTopWidth: 0 }}
              >
                <Flex align={{ base: 'start', lg: 'center' }}>
                  {key === 'words' && (
                    <Box
                      ref={revealWord && index === 0 ? revealFirstWord : undefined}
                      mt={{ base: 1, lg: 0 }}
                      flexShrink={0}
                    >
                      <PronunciationButton word text={item.term} />
                    </Box>
                  )}
                  <Accordion.ItemTrigger
                    py={3}
                    ps={key === 'words' ? 1 : 3}
                    pe={3}
                    gap={3}
                    minW={0}
                    flex={1}
                  >
                    <Flex
                      as="span"
                      flex={1}
                      minW={0}
                      direction={{ base: 'column', lg: 'row' }}
                      align={{ lg: 'center' }}
                      gap={{ base: 1, lg: 4 }}
                    >
                      <Flex
                        as="span"
                        align="center"
                        minW={key === 'words' ? 0 : '30%'}
                        flex={key === 'words' ? { lg: '0 0 max(14rem, 30%)' } : undefined}
                        gap={2}
                        flexWrap="wrap"
                      >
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
                            bg={{ base: 'blackAlpha.100', _dark: 'bg.muted' }}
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
                </Flex>
                <Accordion.ItemContent>
                  <Accordion.ItemBody
                    ref={active === item ? bodyRef : undefined}
                    pt={key === 'words' ? { base: 1, lg: 0 } : 0}
                    pb={4}
                    ps={key === 'words' ? { base: 3, lg: 12 } : 3}
                    pe={3}
                    fontSize="sm"
                    lineHeight="tall"
                  >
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
          {key === 'words' && items.some((item) => item.ipa) && (
            <Text mt={2} fontSize="sm" color="fg.muted">
              {t('speech.ipaNote')}
            </Text>
          )}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

function reserveRegionHeight(
  root: HTMLElement,
  region: HTMLElement,
  remaining: number,
  releaseRef: { current: (() => void) | undefined },
) {
  // Measure before releasing any previous reservation. WebKit can clamp scrollTop
  // to 0 if the outgoing panel hides before the next panel expands.
  const reserved = root.getBoundingClientRect().height - Math.max(0, remaining);
  releaseRef.current?.();
  releaseRef.current = undefined;
  if (region.scrollTop <= 0 || reserved <= 0) {
    return { reserved: 0, release: () => {} };
  }

  root.style.minHeight = `${reserved}px`;
  const release = () => {
    if (releaseRef.current !== release) return;
    root.style.minHeight = '';
    releaseRef.current = undefined;
  };
  releaseRef.current = release;
  return { reserved, release };
}

function reservePageHeight(root: HTMLElement, releasePrevious?: () => void) {
  // Measure before releasing the previous height. WebKit can clamp scrollY
  // between the two tab panels, even before the next paint.
  const page = document.documentElement;
  let y = window.scrollY;
  const remaining = page.scrollHeight - page.clientHeight - y;
  let height = root.getBoundingClientRect().height - remaining;
  releasePrevious?.();
  if (y <= 0 || height <= 0) return;

  // Give back any extra space below a shorter tab as the user scrolls up.
  root.style.minHeight = `${height}px`;
  const trim = () => {
    if (window.scrollY >= y) return;
    height -= y - window.scrollY;
    y = window.scrollY;
    if (y <= 0 || height <= 0) release();
    else root.style.minHeight = `${height}px`;
  };
  const release = () => {
    window.removeEventListener('scroll', trim);
    window.removeEventListener('resize', release);
    root.style.minHeight = '';
  };
  window.addEventListener('scroll', trim);
  window.addEventListener('resize', release);
  return release;
}
