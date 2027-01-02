import { Box, Flex, Grid, ScrollArea, Stack, VisuallyHidden } from '@chakra-ui/react';
import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { matchPath, Navigate, useBlocker, useLocation, useOutletContext } from 'react-router';

import { ConfirmModal, Notice, TextPlaceholder, useBeforeUnload } from '@/base';
import {
  ControlPanel,
  isSegmentTouchedAtom,
  pointerInstructionsDismissedAtom,
  SyntaxParser,
  selectedAnalysisAtom,
  TagDisplayControls,
  TagListAccordion,
  TapSelectionControls,
  tapInstructionsDismissedAtom,
  useAnalysisDataLoader,
} from '@/features/syntax-editor';
import { getLanguageFromPathname, stripLanguagePrefix } from '@/i18n/languages';
import { scheduleSharingBanner } from '@/lib/product-analytics';
import { registerScrollRoot } from '@/lib/scroll-depth';
import { getSyntaxEditorPath, SITE_URLS } from '@/routes/paths';
import EditorAiAnalysis from '../components/editor-ai-analysis';
import SampleStatus from '../components/sample-status';
import EditorSentenceList from '../components/sentence-manager/editor-sentence-list';

const SHORT_VIEWPORT = '@media (max-height: 24rem)';
const SENTENCE_ROW = 'minmax(4rem, 1fr)';

export default function SyntaxEditor() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const selectedAnalysis = useAtomValue(selectedAnalysisAtom);
  const isTapMode = useOutletContext<boolean>();
  const editorGridRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const sentenceRegionRef = useRef<HTMLDivElement>(null);
  const [isInstructionsDismissed, setInstructionsDismissed] = useAtom(
    isTapMode ? tapInstructionsDismissedAtom : pointerInstructionsDismissedAtom,
  );
  const showNotice = isInstructionsDismissed !== true;

  const dismissInstructions = () => {
    const notice = noticeRef.current;
    if (notice?.contains(document.activeElement)) {
      const candidates = editorGridRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]):not([type="hidden"]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      const nextFocusable = candidates
        ? Array.from(candidates).find((element) => !notice.contains(element))
        : undefined;
      (nextFocusable ?? sentenceRegionRef.current)?.focus({ preventScroll: true });
    }
    try {
      setInstructionsDismissed(true);
    } catch {
      // Keep the banner hidden for this session even if storage writes are blocked.
    }
  };

  const { source, sample, samples, loadingSamples, editorEntry, userAnalysisMissing } =
    useAnalysisDataLoader();
  useBeforeUnload(isTouched);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isTouched &&
      stripLanguagePrefix(currentLocation.pathname) !== stripLanguagePrefix(nextLocation.pathname),
  );
  const destination = blocker.location?.pathname;
  const destinationBase = destination ? stripLanguagePrefix(destination) : undefined;
  const leavingEditor =
    destinationBase &&
    !matchPath(SITE_URLS.EDITOR.ROOT, destinationBase) &&
    !matchPath(SITE_URLS.EDITOR.EDIT, destinationBase);
  const routeLanguage = getLanguageFromPathname(pathname);

  const sampleStatus = (!source || source === 'sample') &&
    editorEntry?.source !== 'user' &&
    !sample && (
      <SampleStatus
        state={
          loadingSamples || editorEntry
            ? 'loading'
            : samples.isError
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

  useEffect(() => {
    if (sentenceStatus || selectedAnalysis?.source !== 'user') return;
    scheduleSharingBanner(selectedAnalysis.id, pathname);
  }, [pathname, selectedAnalysis, sentenceStatus]);

  useLayoutEffect(() => {
    if (!isTapMode || !sentenceRegionRef.current) return;
    return registerScrollRoot(sentenceRegionRef.current);
  }, [isTapMode]);

  const sentenceRegionProps = {
    ref: sentenceRegionRef,
    tabIndex: isTapMode ? 0 : -1,
    role: 'region',
    'aria-label': t('editor.sentenceRegion'),
    _focusVisible: { outlineOffset: '-2px' },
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
  const lastRow = isTapMode ? SENTENCE_ROW : '1fr';
  const templateRows = showNotice ? `auto auto ${lastRow}` : `auto ${lastRow}`;

  return (
    <Flex direction="column" flex={1} minH={isTapMode ? 0 : undefined}>
      <VisuallyHidden asChild>
        <h1>{t('home.editorLink')}</h1>
      </VisuallyHidden>
      {editorEntry && (
        <Navigate
          to={getSyntaxEditorPath(editorEntry.source, editorEntry.id, routeLanguage)}
          replace
        />
      )}
      <Grid
        ref={editorGridRef}
        templateColumns={isTapMode ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) min(25rem, 44%)'}
        templateRows={templateRows}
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
                marginInlineStart: 'calc(-1 * var(--sentence-viewport-start-offset))',
                marginInlineEnd: 'calc(-1 * var(--vertical-scrollbar-offset))',
                paddingInlineStart: 'var(--sentence-viewport-start-offset)',
                paddingInlineEnd: 'var(--vertical-scrollbar-offset)',
                [SHORT_VIEWPORT]: { gridTemplateRows: `auto ${SENTENCE_ROW}`, pt: 2 },
              }
            : undefined
        }
      >
        {showNotice && (
          <Notice
            ref={noticeRef}
            gridColumn="1 / -1"
            css={isTapMode ? { [SHORT_VIEWPORT]: { display: 'none' } } : undefined}
            text={isTapMode ? t('editor.tapInstructions') : t('editor.pointerInstructions')}
            onClose={dismissInstructions}
            closeLabel={t('editor.closeInstructions')}
          />
        )}
        {isTapMode ? (
          <TagDisplayControls isTapMode>
            <EditorSentenceList source={listSource} isTapMode />
          </TagDisplayControls>
        ) : (
          <>
            <TagListAccordion
              minW={0}
              onKeyboardSelect={() => {
                requestAnimationFrame(() =>
                  sentenceRegionRef.current
                    ?.querySelector<HTMLElement>('[data-token-index="0"]')
                    ?.focus(),
                );
              }}
            />
            <Stack
              gridColumn={2}
              gridRow={showNotice ? '2 / span 2' : '1 / span 2'}
              gap={3}
              minW={0}
            >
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
          >
            <ScrollArea.Viewport
              {...sentenceRegionProps}
              data-sentence-scroll=""
              style={{ overflowX: 'hidden' }}
            >
              <ScrollArea.Content
                ps="var(--sentence-viewport-start-offset)"
                pt={1}
                pb={4}
                flexShrink={0}
                style={{ minWidth: 0 }}
              >
                {sentenceContent}
              </ScrollArea.Content>
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar orientation="vertical" bg="transparent">
              <ScrollArea.Thumb bg="gray.500" />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        ) : (
          <Box gridColumn={1} minW={0} mt="-4px" pt="4px" pb={4} px={4} {...sentenceRegionProps}>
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
