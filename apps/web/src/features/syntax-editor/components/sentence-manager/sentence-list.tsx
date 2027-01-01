import {
  Badge,
  Box,
  Button,
  Flex,
  ScrollArea,
  Stack,
  StackSeparator,
  Tabs,
  useDisclosure,
} from '@chakra-ui/react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Meh } from 'lucide-react';
import { Fragment, type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { ConfirmModal, TextPlaceholder, tokenJoiner } from '@/base';
import { ElasticIndicator } from '@/base/components/ui/elastic-indicator';
import {
  useDeleteUserExplanations,
  useExplanationBadges,
} from '@/features/syntax-analyzer/api/get-explanation';
import { useEditorSamples } from '@/features/syntax-editor/hooks/use-editor-samples';
import {
  clearUserAnalysesActionAtom,
  removeUserAnalysisActionAtom,
  userAnalysisListAtom,
} from '@/features/syntax-editor/store/analysis-store';
import type { AnalysisSource, TAnalysis } from '@/features/syntax-editor/types/analysis';
import { getActiveLanguage } from '@/i18n';
import { getLanguageFromPathname } from '@/i18n/languages';
import { showToast } from '@/lib/toast';
import { getSyntaxEditorPath } from '@/routes';
import SampleStatus from '../sample-status';
import DeletableSentence from './deletable-sentence';

const EDITOR_LIST_HEIGHT = '18.5rem';
const DRAWER_SCROLLBAR_INSET = 3;

function DesktopSentenceScrollArea({ children }: { children: ReactNode }) {
  return (
    <ScrollArea.Root
      h={EDITOR_LIST_HEIGHT}
      w="auto"
      me="calc(-1 * var(--scrollbar-click-area))"
      size="xs"
      variant="always"
    >
      <ScrollArea.Viewport pe="var(--scrollbar-click-area)" tabIndex={0}>
        <ScrollArea.Content flexShrink={0} style={{ minWidth: 0 }}>
          {children}
        </ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar orientation="vertical" bg="transparent">
        <ScrollArea.Thumb />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}

interface SentenceListProps {
  activeTab: string;
  onTabChange: (value: string) => void;
  editor?: { current: TAnalysis | null; closeButton?: ReactNode };
}

export default function SentenceList({ activeTab, onTabChange, editor }: SentenceListProps) {
  const { t, i18n } = useTranslation();
  const language = getActiveLanguage(i18n);
  const deleteExplanations = useDeleteUserExplanations();
  const tabs: { label: string; source: AnalysisSource }[] = [
    { label: t('editor.userSentences'), source: 'user' },
    { label: t('editor.sampleSentences'), source: 'sample' },
  ];
  const { pathname } = useLocation();
  const routeLanguage = getLanguageFromPathname(pathname);
  const userAnalyses = useAtomValue(userAnalysisListAtom);
  const samples = useEditorSamples(activeTab === 'sample');
  const combinedAnalysisList = { user: userAnalyses, sample: samples.data ?? [] };
  const getBadge = useExplanationBadges(language, combinedAnalysisList.sample);
  const removeUserAnalysis = useSetAtom(removeUserAnalysisActionAtom);
  const clearUserAnalyses = useSetAtom(clearUserAnalysesActionAtom);
  const deleteSentences = (id?: string) => {
    const deleted = id === undefined ? clearUserAnalyses() : removeUserAnalysis(id);
    if (!deleted) {
      showToast({ title: t('editor.sentenceChangesSaveError'), status: 'error' });
      return;
    }
    void deleteExplanations(id);
  };
  const clearConfirmation = useDisclosure();
  const userTabRef = useRef<HTMLButtonElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const [parent] = useAutoAnimate();
  const closeButton = editor?.closeButton;
  const isDesktopEditor = !!editor && !closeButton;
  const ListViewport = isDesktopEditor ? DesktopSentenceScrollArea : Fragment;

  return (
    <Tabs.Root
      value={activeTab}
      onValueChange={({ value }) => onTabChange(value)}
      colorPalette="teal"
      display="flex"
      flexDirection="column"
      minH={0}
    >
      <Flex
        align="center"
        gap={2}
        flexShrink={0}
        flexWrap={editor ? undefined : 'wrap'}
        containerType={editor ? undefined : 'inline-size'}
        position={editor ? 'relative' : undefined}
      >
        {editor && (
          <Box
            aria-hidden
            position="absolute"
            insetInlineStart={0}
            insetInlineEnd={closeButton ? -DRAWER_SCROLLBAR_INSET : 0}
            bottom={0}
            pe={closeButton ? DRAWER_SCROLLBAR_INSET : undefined}
            // Match the drawer panel's end padding and reserved native scrollbar space.
            overflowY={closeButton ? 'hidden' : undefined}
            scrollbarGutter={closeButton ? 'stable' : undefined}
            pointerEvents="none"
          >
            <Box data-testid="sentence-tab-divider" h="2px" bg="border" />
          </Box>
        )}
        <Tabs.List
          aria-label={t('editor.sentenceList')}
          flex={editor ? 1 : '1 0 max-content'}
          maxW={editor ? undefined : 'full'}
          flexWrap="wrap"
          borderColor={editor ? 'transparent' : undefined}
          _before={
            editor
              ? undefined
              : {
                  content: '""',
                  position: 'absolute',
                  insetInlineStart: 0,
                  insetBlockStart: '100%',
                  inlineSize: '100cqi',
                  blockSize: '2px',
                  bg: 'border',
                  pointerEvents: 'none',
                }
          }
        >
          {tabs.map(({ label, source }) => (
            <Tabs.Trigger
              minH={11}
              px={editor ? 2 : { base: 3, sm: 4 }}
              fontSize={editor ? 'sm' : undefined}
              ref={source === 'user' ? userTabRef : undefined}
              value={source}
              data-indicator-value={source}
              css={{ '&[aria-selected=true]::before': { display: 'none' } }}
              key={source}
            >
              {label}
            </Tabs.Trigger>
          ))}
          <ElasticIndicator value={activeTab} underline />
        </Tabs.List>
        {closeButton}
        {!editor && activeTab === 'user' && (
          <>
            <Button
              ref={clearButtonRef}
              type="button"
              variant="ghost"
              colorPalette="gray"
              size="sm"
              minH={11}
              ms="auto"
              alignSelf="start"
              flexShrink={0}
              position="relative"
              isolation="isolate"
              _hover={{
                bg: 'transparent',
                _before: {
                  content: '""',
                  position: 'absolute',
                  inset: '3px',
                  borderRadius: 'md',
                  bg: 'bg.muted',
                  pointerEvents: 'none',
                  zIndex: -1,
                },
              }}
              disabled={!combinedAnalysisList.user.length}
              onClick={clearConfirmation.onOpen}
            >
              {t('editor.deleteAllSentences')}
            </Button>
            <ConfirmModal
              isOpen={clearConfirmation.open}
              onClose={clearConfirmation.onClose}
              onConfirm={() => {
                deleteSentences();
                clearConfirmation.onClose();
              }}
              finalFocusEl={() =>
                clearButtonRef.current?.disabled ? userTabRef.current : clearButtonRef.current
              }
              headerContent={t('editor.deleteAllSentencesTitle')}
              bodyContent={t('editor.deleteAllSentencesConfirm')}
              confirmLabel={t('editor.deleteAllSentences')}
              destructive
            />
          </>
        )}
      </Flex>
      <Tabs.ContentGroup
        display={editor ? 'flex' : undefined}
        flexDirection="column"
        minH={0}
        me={closeButton ? -DRAWER_SCROLLBAR_INSET : undefined}
      >
        {tabs.map(({ source }) => (
          <Tabs.Content
            value={source}
            p={0}
            pt={editor ? 0 : { mdDown: 2 }}
            pe={closeButton ? DRAWER_SCROLLBAR_INSET : undefined}
            h={closeButton ? EDITOR_LIST_HEIGHT : undefined}
            minH={0}
            maxH={closeButton ? EDITOR_LIST_HEIGHT : undefined}
            overflowY={closeButton ? 'auto' : undefined}
            scrollbarGutter={closeButton ? 'stable' : undefined}
            overscrollBehaviorY={closeButton ? 'contain' : undefined}
            {...(isDesktopEditor && { tabIndex: -1 })}
            key={source}
          >
            <ListViewport>
              <Stack
                gap={0}
                separator={<StackSeparator />}
                ref={!editor && source === 'user' ? parent : undefined}
                pt={editor ? 1 : undefined}
                pb={closeButton ? 1 : undefined}
                maxH={editor ? undefined : '29rem'}
                overflowY={editor ? undefined : 'auto'}
              >
                {source === 'user' && !userAnalyses.length && (
                  <TextPlaceholder
                    px={1.5}
                    py={3.5}
                    text={t('editor.noUserSentences')}
                    endIcon={Meh}
                  />
                )}
                {source === 'sample' && !samples.data?.length && (
                  <SampleStatus
                    state={
                      samples.isFetching || samples.isPending
                        ? 'loading'
                        : samples.isError
                          ? 'error'
                          : 'empty'
                    }
                    onRetry={() => void samples.refetch()}
                  />
                )}
                {combinedAnalysisList[source].map((analysis, index) => {
                  const path = getSyntaxEditorPath(source, analysis.id, routeLanguage);
                  const badge = getBadge(analysis, index);
                  const badges = (analysis.isAnalyzedByGPT || badge) && (
                    <Flex
                      as="span"
                      display="inline-flex"
                      verticalAlign="middle"
                      gap={1.5}
                      flexWrap="wrap"
                      maxW="full"
                    >
                      {analysis.isAnalyzedByGPT && <Badge colorPalette="orange">AI</Badge>}
                      {badge && (
                        <Badge
                          colorPalette={badge === 'notes' ? 'purple' : 'blue'}
                          lang="en"
                          textTransform="none"
                        >
                          {badge === 'notes'
                            ? t('explanation.notesBadge')
                            : t('explanation.translationBadge')}
                        </Badge>
                      )}
                    </Flex>
                  );
                  if (editor) {
                    const current =
                      editor.current?.source === source && editor.current.id === analysis.id;
                    return (
                      <Box
                        asChild
                        key={analysis.id}
                        px={2}
                        py={2.5}
                        minH={11}
                        overflowWrap="anywhere"
                        focusRingOffset="-2px"
                        _hover={{ bg: 'bg.muted' }}
                        _currentPage={{
                          bg: 'teal.subtle',
                          color: 'teal.fg',
                          fontWeight: 'semibold',
                          _hover: { bg: 'teal.muted' },
                        }}
                      >
                        <Link
                          to={path}
                          aria-current={current ? 'page' : undefined}
                          onClick={current ? (event) => event.preventDefault() : undefined}
                          lang="en"
                        >
                          <span data-ph-mask={source === 'user' ? '' : undefined}>
                            {tokenJoiner(analysis.sentence)}
                          </span>
                          {badges && ' '}
                          {badges}
                        </Link>
                      </Box>
                    );
                  }
                  return (
                    <DeletableSentence
                      key={analysis.id}
                      editorPath={path}
                      createdAt={source === 'user' ? analysis.createdAt : undefined}
                      sentence={analysis.sentence}
                      maskSentence={source === 'user'}
                      hideDeleteButton={source === 'sample'}
                      onDelete={() => deleteSentences(analysis.id)}
                      badges={badges}
                    />
                  );
                })}
              </Stack>
            </ListViewport>
          </Tabs.Content>
        ))}
      </Tabs.ContentGroup>
    </Tabs.Root>
  );
}
