import { Box, Flex, Grid, ScrollArea, Stack } from '@chakra-ui/react';
import { useAtomValue } from 'jotai';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { matchPath, Navigate, useBlocker, useOutletContext } from 'react-router';

import { ConfirmModal, Notice, useBeforeUnload } from '@/base';
import {
  ControlPanel,
  isSegmentTouchedAtom,
  SyntaxParser,
  selectedAnalysisAtom,
  TagDisplayControls,
  TagListAccordion,
  TapSelectionControls,
  useAnalysisDataLoader,
} from '@/features/syntax-editor';
import { getSyntaxEditorPath, SITE_URLS } from '@/routes/paths';
import SampleStatus from '../components/sample-status';
import EditorSentenceList from '../components/sentence-manager/editor-sentence-list';

const SHORT_VIEWPORT = '@media (max-height: 24rem)';
const SENTENCE_ROW = 'minmax(calc(4rem + var(--horizontal-scrollbar-overlap)), 1fr)';

export default function SyntaxEditor() {
  const { t } = useTranslation();
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const currentSentence = useAtomValue(selectedAnalysisAtom);
  const isTapMode = useOutletContext<boolean>();
  const sentenceRegionRef = useRef<HTMLDivElement>(null);

  const { source, sample, samples } = useAnalysisDataLoader();
  useBeforeUnload(isTouched);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const nextSentenceId = nextLocation.state?.sentenceId;
    return (
      isTouched &&
      (currentLocation.pathname !== nextLocation.pathname ||
        (!!nextSentenceId && nextSentenceId !== currentSentence?.id))
    );
  });
  const destination = blocker.location?.pathname;
  const leavingEditor =
    destination &&
    !matchPath(SITE_URLS.EDITOR.ROOT, destination) &&
    !matchPath(SITE_URLS.EDITOR.EDIT, destination);

  const loadingSamples = samples.isFetching || samples.isPending;
  const firstSample = samples.data?.[0];
  if (!source && !loadingSamples && firstSample) {
    return <Navigate to={getSyntaxEditorPath('sample', firstSample.id)} replace />;
  }

  const sampleStatus = (!source || source === 'sample') && !sample && (
    <SampleStatus
      state={loadingSamples ? 'loading' : !samples.data ? 'error' : source ? 'missing' : 'empty'}
      onRetry={() => void samples.refetch()}
    />
  );

  const sentenceRegionProps = {
    ref: sentenceRegionRef,
    tabIndex: 0,
    role: 'region',
    'aria-label': t('editor.sentenceRegion'),
    _focusVisible: { outlineOffset: '-2px' },
  };

  return (
    <Flex direction="column" flex={1} minH={isTapMode ? 0 : undefined}>
      <Grid
        templateColumns={isTapMode ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 288px'}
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
                '--vertical-scrollbar-offset': '8px',
                '--horizontal-scrollbar-overlap': '5.5px',
                marginInlineEnd: 'calc(-1 * var(--vertical-scrollbar-offset))',
                marginBlockEnd: 'calc(-1 * var(--horizontal-scrollbar-overlap))',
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
            <EditorSentenceList isTapMode />
          </TagDisplayControls>
        ) : (
          <>
            <TagListAccordion minW={0} />
            <Stack gridColumn={2} gridRow="2 / span 2" gap={3} minW={0}>
              <ControlPanel />
              <EditorSentenceList />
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
            w="calc(100% + var(--vertical-scrollbar-offset))"
            pe="calc(var(--scrollbar-click-area) + var(--vertical-scrollbar-offset))"
            pb="calc(var(--scrollbar-click-area) + var(--horizontal-scrollbar-overlap))"
          >
            <ScrollArea.Viewport {...sentenceRegionProps}>
              <ScrollArea.Content px={4} pt={2} pb={4}>
                {sampleStatus || <SyntaxParser isTapMode />}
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
            pb={4}
            px={4}
            pt={2}
            {...sentenceRegionProps}
          >
            {sampleStatus || <SyntaxParser />}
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
