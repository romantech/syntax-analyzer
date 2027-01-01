import { Box, Flex, IconButton, ScrollArea } from '@chakra-ui/react';
import { useAtomValue } from 'jotai';
import { Copy, Meh } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { TextPlaceholder, ThreeDotsWave, Tooltip, tokenJoiner, useTransitionLoading } from '@/base';
import { getAnalysisTokenError } from '@/features/syntax-analyzer/schemes/analysis-form-schema';
import {
  CONSTITUENT_DATA_ATTRS,
  deleteModeAtom,
  hasAddedTagAtom,
  Sentence,
  selectedTagAtom,
  showFullTagNamesAtom,
  type TAnalysis,
  TokenList,
  type TSegment,
  tagInfoModeAtom,
  useCalculateNestingLevel,
  useSyntaxParserAnalysis,
} from '@/features/syntax-editor';
import { getLearningSegment } from '@/features/syntax-editor/helpers/learning-tags';
import {
  areAllOverviewTagsVisible,
  getOverviewDetails,
  toggleOverviewExpansion,
} from '@/features/syntax-editor/helpers/overview-details';
import { useCopySentence } from '@/features/syntax-editor/hooks/use-copy-sentence';
import AllTagsButton from './all-tags-button';
import ExportImageControl from './export-image-dialog';
import { PronunciationButton, PronunciationProvider } from './pronunciation';
import SegmentList, { hasOverviewTags } from './segment-list';
import SentenceExplanation, { type TranslationSnapshot } from './sentence-explanation';
import '@/features/syntax-editor/styles/constituent.scss';

export default function SyntaxParser({ isTapMode = false }: { isTapMode?: boolean }) {
  const { t } = useTranslation();
  const { analysis, segment, isAnalyzedByGPT } = useSyntaxParserAnalysis();
  const isLoading = useTransitionLoading([analysis, segment]);

  if (isLoading) return <ThreeDotsWave delay={300} />;

  if (!segment || !analysis) {
    return (
      <TextPlaceholder
        fontSize="3xl"
        fontWeight="bold"
        pl={4}
        text={t('editor.noSelectedSentence')}
        endIcon={Meh}
      />
    );
  }

  return (
    <AnalysisSentence
      key={`${analysis.source}:${analysis.id}`}
      analysis={analysis}
      segment={segment}
      isAnalyzedByGPT={isAnalyzedByGPT}
      isTapMode={isTapMode}
    />
  );
}

function AnalysisSentence({
  analysis,
  segment,
  isAnalyzedByGPT,
  isTapMode,
}: {
  analysis: TAnalysis;
  segment: TSegment;
  isAnalyzedByGPT: boolean;
  isTapMode: boolean;
}) {
  const { t, i18n } = useTranslation();
  const copySentence = useCopySentence();
  const sentenceText = tokenJoiner(analysis.sentence);
  const sentenceRef = useRef<HTMLParagraphElement>(null);
  const sentenceId = useId();
  const [highlighted, setHighlighted] = useState<number[]>([]);
  const [translationState, setTranslationState] = useState<TranslationSnapshot>({ open: false });
  const showFullTagNames = useAtomValue(showFullTagNamesAtom);
  const [showAllTags, setShowAllTags] = useState(false);
  const [toggled, setToggled] = useState<ReadonlySet<number>>(() => new Set());
  const [previouslyVisibleTags, setPreviouslyVisibleTags] = useState<ReadonlySet<number>>();
  const selectedTag = useAtomValue(selectedTagAtom);
  const hasTags = useAtomValue(hasAddedTagAtom);
  const deleteMode = useAtomValue(deleteModeAtom);
  const isEditing = !!selectedTag || deleteMode;
  useEffect(() => {
    if (!highlighted.length || isEditing) return;
    const tokens = sentenceRef.current?.querySelectorAll<HTMLElement>('[data-explained]');
    const first = tokens?.[0];
    const last = tokens?.[tokens.length - 1];
    const viewport = sentenceRef.current?.closest('[data-sentence-viewport]');
    if (!first || !last || !viewport) return;
    const { left } = first.getBoundingClientRect();
    const { right } = last.getBoundingClientRect();
    const view = viewport.getBoundingClientRect();
    if (left < view.left || right > view.right) {
      viewport.scrollBy({
        left: left - view.left - Math.max(16, (view.width - (right - left)) / 2),
      });
    }
  }, [highlighted, isEditing]);
  const showTagDescriptions = useAtomValue(tagInfoModeAtom) && !isEditing;
  const learningSegment = useMemo(
    () => (isAnalyzedByGPT ? getLearningSegment(segment, analysis.sentence) : segment),
    [isAnalyzedByGPT, analysis.sentence, segment],
  );
  const hasOverview = isAnalyzedByGPT && hasOverviewTags(learningSegment);
  const displayedSegment = isEditing ? segment : learningSegment;
  const overviewDetails = useMemo(
    () =>
      hasOverview && !isEditing
        ? getOverviewDetails(learningSegment, toggled, showAllTags)
        : undefined,
    [hasOverview, isEditing, learningSegment, toggled, showAllTags],
  );
  const allTagsVisible =
    isEditing ||
    (!!overviewDetails &&
      (showAllTags || toggled.size > 0) &&
      areAllOverviewTagsVisible(learningSegment, overviewDetails));
  const overviewBaseline = useMemo(
    () => (hasOverview && !isEditing ? getOverviewDetails(learningSegment, new Set()) : undefined),
    [hasOverview, isEditing, learningSegment],
  );

  const markRevealedTags = (animate: boolean) => {
    if (!animate || !sentenceRef.current) {
      setPreviouslyVisibleTags(undefined);
      return;
    }

    const labels = sentenceRef.current.querySelectorAll('.constituent-label');
    setPreviouslyVisibleTags(
      new Set(Array.from(labels, (label) => Number(label.getAttribute(CONSTITUENT_DATA_ATTRS.ID)))),
    );
  };

  const toggle = (segmentId: number, animate: boolean) => {
    markRevealedTags(animate && !overviewDetails?.get(segmentId)?.expanded);
    setToggled((previous) => toggleOverviewExpansion(previous, segmentId));
  };

  useEffect(() => {
    if (!previouslyVisibleTags) return;
    const timeout = window.setTimeout(() => setPreviouslyVisibleTags(undefined), 200);
    return () => window.clearTimeout(timeout);
  }, [previouslyVisibleTags]);

  useCalculateNestingLevel({
    targetRef: sentenceRef,
    segment: displayedSegment,
    isTapMode,
    overviewDetails,
    showFullTagNames,
    showTagDescriptions,
    language: i18n.resolvedLanguage,
  });

  const exportAction = (
    <>
      <Tooltip label={t('editor.copySentence')}>
        <IconButton
          type="button"
          variant="plain"
          boxSize={11}
          color="fg"
          _hover={{ color: 'teal.fg' }}
          aria-label={t('editor.copySentence')}
          disabled={!sentenceText}
          onClick={() => copySentence(sentenceText)}
        >
          <Copy aria-hidden />
        </IconButton>
      </Tooltip>
      <ExportImageControl
        analysis={analysis}
        segment={displayedSegment}
        overviewDetails={overviewDetails}
        overviewBaseline={overviewBaseline}
        allTagsVisible={allTagsVisible}
        showFullTagNames={showFullTagNames}
        disabled={isEditing}
        isTapMode={isTapMode}
        translation={translationState.text}
        defaultIncludeTranslation={translationState.open}
      />
    </>
  );

  return (
    <PronunciationProvider key={JSON.stringify(analysis.sentence)}>
      <Flex align="center" gap={2} mb={isTapMode ? 1 : 2} wrap="wrap">
        {hasOverview && (
          <AllTagsButton
            expanded={allTagsVisible}
            sentenceId={sentenceId}
            disabled={isEditing}
            isTapMode={isTapMode}
            onClick={(event) => {
              markRevealedTags(event.detail > 0 && !allTagsVisible);
              setToggled(new Set());
              setShowAllTags(!allTagsVisible);
            }}
          />
        )}
        <PronunciationButton text={sentenceText} />
      </Flex>
      <ScrollArea.Root
        size="sm"
        variant="always"
        h="auto"
        w="auto"
        ms={-4}
        me={isTapMode ? 0 : -4}
        pb={4}
        css={{
          '&:has(+ [data-sentence-explanation])': {
            // Center the scrollbar hit area on the explanation's 1px border.
            mb: 'calc((var(--scrollbar-click-area) + 1px) / -2)',
          },
        }}
      >
        <ScrollArea.Viewport
          data-sentence-viewport=""
          role="group"
          aria-labelledby={sentenceId}
          tabIndex={0}
          h="auto"
          _focusVisible={{ outlineOffset: '-2px' }}
          css={
            isTapMode
              ? {
                  // Reveal leading labels at the start, then clip scrolling text at the gutter.
                  clipPath:
                    'inset(0 0 0 min(var(--scroll-area-overflow-x-start, 0px), var(--sentence-viewport-start-offset)))',
                }
              : undefined
          }
        >
          <ScrollArea.Content ps={4} pe={isTapMode ? 0 : 4}>
            <Sentence
              ref={sentenceRef}
              id={sentenceId}
              isTapMode={isTapMode}
              animateTagColors={!!overviewDetails}
            >
              <SegmentList
                segment={displayedSegment}
                tokenElements={TokenList({
                  sentence: analysis.sentence,
                  isTapMode,
                  highlighted: isEditing ? [] : highlighted,
                  maskText: analysis.source === 'user',
                })}
                overview={overviewDetails && { details: overviewDetails, toggle }}
                overviewBaseline={overviewBaseline}
                previouslyVisibleTags={isEditing ? undefined : previouslyVisibleTags}
                descriptionMode={showTagDescriptions ? (isTapMode ? 'tap' : 'hover') : undefined}
              />
            </Sentence>
          </ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar
          orientation="horizontal"
          bg="transparent"
          ms={4}
          me={isTapMode ? 0 : 4}
        >
          <ScrollArea.Thumb bg="gray.500" _dark={{ bg: 'gray.400' }} />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
      {!getAnalysisTokenError(analysis.sentence) ? (
        <SentenceExplanation
          key={i18n.resolvedLanguage}
          analysis={analysis}
          canRequest={analysis.source === 'user' && hasTags}
          onHighlight={setHighlighted}
          onTranslationStateChange={setTranslationState}
          exportAction={exportAction}
        />
      ) : (
        <Box data-sentence-explanation="" pt={2} borderTopWidth={1}>
          <Flex align="center" justify="end">
            {exportAction}
          </Flex>
        </Box>
      )}
    </PronunciationProvider>
  );
}
