import { Box, Flex, Grid, ScrollArea, Stack } from '@chakra-ui/react';
import { useAtomValue } from 'jotai';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { matchPath, Navigate, useBlocker, useOutletContext } from 'react-router';

import { ConfirmModal, Notice, TextPlaceholder, useBeforeUnload } from '@/base';
import {
  ControlPanel,
  isSegmentTouchedAtom,
  SyntaxParser,
  TagDisplayControls,
  TagListAccordion,
  TapSelectionControls,
  useAnalysisDataLoader,
} from '@/features/syntax-editor';
import { getSyntaxEditorPath, SITE_URLS } from '@/routes/paths';
import EditorAiAnalysis from '../components/editor-ai-analysis';
import SampleStatus from '../components/sample-status';
import EditorSentenceList from '../components/sentence-manager/editor-sentence-list';

const SHORT_VIEWPORT = '@media (max-height: 24rem)';
const SENTENCE_ROW = 'minmax(calc(4rem + var(--horizontal-scrollbar-overlap)), 1fr)';

export default function SyntaxEditor() {
  const { t } = useTranslation();
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const isTapMode = useOutletContext<boolean>();
  const sentenceRegionRef = useRef<HTMLDivElement>(null);

  const { source, sample, samples, loadingSamples, editorEntry, userAnalysisMissing } =
    useAnalysisDataLoader();
  useBeforeUnload(isTouched);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isTouched && currentLocation.pathname !== nextLocation.pathname,
  );
  const destination = blocker.location?.pathname;
  const leavingEditor =
    destination &&
    !matchPath(SITE_URLS.EDITOR.ROOT, destination) &&
    !matchPath(SITE_URLS.EDITOR.EDIT, destination);

  const sampleStatus = (!source || source === 'sample') &&
    editorEntry?.source !== 'user' &&
    !sample && (
      <SampleStatus
        state={
          loadingSamples || editorEntry
            ? 'loading'
            : !samples.data
              ? 'error'
              : source
                ? 'missing'
                : 'empty'
        }
        onRetry={() => void samples.refetch()}
      />
    );
  const sentenceStatus =
    sampleStatus ||
    (userAnalysisMissing && (
      <TextPlaceholder role="status" px={2} py={3} text={t('editor.userSentenceNotFound')} />
    ));

  const sentenceRegionProps = {
    ref: sentenceRegionRef,
    tabIndex: 0,
    role: 'region',
    'aria-label': t('editor.sentenceRegion'),
    _focusVisible: { outlineOffset: '-2px' },
    containerType: 'inline-size',
  };
  const sentenceContent =
    sentenceStatus ||
    (source && (
      <>
        <SyntaxParser isTapMode={isTapMode} />
        <EditorAiAnalysis isTapMode={isTapMode} sentenceRegionRef={sentenceRegionRef} />
      </>
    ));
  const listSource = source ?? editorEntry?.source;

  return (
    <Flex direction="column" flex={1} minH={isTapMode ? 0 : undefined}>
      {editorEntry && (
        <Navigate to={getSyntaxEditorPath(editorEntry.source, editorEntry.id)} replace />
      )}
      <Grid
        templateColumns={isTapMode ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 25rem'}
        templateRows={isTapMode ? `auto auto ${SENTENCE_ROW}` : 'auto auto 1fr'}
        flex={1}
        alignContent="start"
        alignItems="start"
        overflowY={isTapMode ? 'auto' : undefined}
        overscrollBehaviorY={isTapMode ? 'contain' : undefined}
        gap={isTapMode ? 2 : 5}
        pt={isTapMode ? 4 : 5}
        pb={isTapMode ? 0 : 5}
        css={
          isTapMode
            ? {
                // Keep the outer scroller from clipping labels before the first word.
                '--sentence-viewport-start-offset': 'var(--chakra-spacing-4)',
                // Reserve the 6px scrollbar and its two 2px margins outside the sentence.
                '--vertical-scrollbar-offset': '10px',
                '--horizontal-scrollbar-overlap': '5.5px',
                marginInlineStart: 'calc(-1 * var(--sentence-viewport-start-offset))',
                marginInlineEnd: 'calc(-1 * var(--vertical-scrollbar-offset))',
                marginBlockEnd: 'calc(-1 * var(--horizontal-scrollbar-overlap))',
                paddingInlineStart: 'var(--sentence-viewport-start-offset)',
                paddingInlineEnd: 'var(--vertical-scrollbar-offset)',
                [SHORT_VIEWPORT]: { gridTemplateRows: `auto ${SENTENCE_ROW}`, pt: 2 },
              }
            : undefined
        }
      >
        <Notice
          gridColumn="1 / -1"
          css={isTapMode ? { [SHORT_VIEWPORT]: { display: 'none' } } : undefined}
          text={isTapMode ? t('editor.tapInstructions') : t('editor.pointerInstructions')}
        />
        {isTapMode ? (
          <TagDisplayControls isTapMode>
            <EditorSentenceList source={listSource} isTapMode />
          </TagDisplayControls>
        ) : (
          <>
            <TagListAccordion minW={0} />
            <Stack gridColumn={2} gridRow="2 / span 2" gap={3} minW={0}>
              <ControlPanel />
              <EditorSentenceList source={listSource} />
            </Stack>
          </>
        )}
        {isTapMode ? (
          <ScrollArea.Root
            gridColumn="1 / -1"
            minW={0}
            alignSelf="stretch"
            size="sm"
            variant="always"
            w="calc(100% + var(--sentence-viewport-start-offset) + var(--vertical-scrollbar-offset))"
            ms="calc(-1 * var(--sentence-viewport-start-offset))"
            pe="var(--scrollbar-click-area)"
            pb="calc(var(--scrollbar-click-area) + var(--horizontal-scrollbar-overlap))"
          >
            <ScrollArea.Viewport
              {...sentenceRegionProps}
              css={{
                // Reveal the leading tag at the start, then clip scrolling text at the gutter.
                clipPath:
                  'inset(0 0 0 min(var(--scroll-area-overflow-x-start, 0px), var(--sentence-viewport-start-offset)))',
              }}
            >
              <ScrollArea.Content ps="var(--sentence-viewport-start-offset)" pt={1} pb={4}>
                {sentenceContent}
              </ScrollArea.Content>
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar
              orientation="vertical"
              bg="transparent"
              style={{ bottom: 'calc(var(--corner-height) + var(--horizontal-scrollbar-overlap))' }}
            >
              <ScrollArea.Thumb bg="gray.500" />
            </ScrollArea.Scrollbar>
            <ScrollArea.Scrollbar
              orientation="horizontal"
              bg="transparent"
              zIndex="calc(var(--chakra-z-index-sticky) + 1)"
              style={{
                insetInlineStart: 'var(--sentence-viewport-start-offset)',
                insetInlineEnd: 'calc(var(--corner-width) + var(--vertical-scrollbar-offset))',
              }}
            >
              <ScrollArea.Thumb bg="gray.500" />
            </ScrollArea.Scrollbar>
            <ScrollArea.Corner bg="transparent" />
          </ScrollArea.Root>
        ) : (
          <Box
            gridColumn={1}
            minW={0}
            overflow="auto"
            mt="-4px"
            pt="4px"
            pb={4}
            px={4}
            {...sentenceRegionProps}
          >
            {sentenceContent}
          </Box>
        )}
      </Grid>
      {isTapMode && <TapSelectionControls sentenceRegionRef={sentenceRegionRef} />}
      <ConfirmModal
        isOpen={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        headerContent={leavingEditor ? t('editor.leaveEditor') : t('editor.switchSentence')}
        bodyContent={t('editor.switchSentenceConfirm')}
        confirmLabel={
          leavingEditor ? t('editor.leaveEditorAction') : t('editor.switchSentenceAction')
        }
        destructive
      />
    </Flex>
  );
}
