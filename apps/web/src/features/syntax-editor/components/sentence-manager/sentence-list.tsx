import {
  Badge,
  Box,
  Button,
  CloseButton,
  Flex,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  ScrollArea,
  Stack,
  StackSeparator,
  Tabs,
  Text,
  useDisclosure,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Meh, Search, X } from 'lucide-react';
import { type ReactNode, type Ref, useCallback, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { ConfirmModal, TextPlaceholder, Tooltip, tokenJoiner } from '@/base';
import { ElasticIndicator } from '@/base/components/ui/elastic-indicator';
import {
  useDeleteUserExplanations,
  useExplanationBadges,
} from '@/features/syntax-analyzer/api/get-explanation';
import { CONTROL_OPEN_POPUP_DELAY } from '@/features/syntax-editor/constants/settings';
import {
  filterAnalysesByQuery,
  normalizeSentenceSearchQuery,
} from '@/features/syntax-editor/helpers/sentence-search';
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

function DesktopSentenceScrollArea({
  children,
  viewportRef,
}: {
  children: ReactNode;
  viewportRef?: Ref<HTMLDivElement>;
}) {
  return (
    <ScrollArea.Root
      h={EDITOR_LIST_HEIGHT}
      w="auto"
      me="calc(-1 * var(--scrollbar-click-area))"
      size="xs"
      variant="always"
    >
      <ScrollArea.Viewport ref={viewportRef} pe="var(--scrollbar-click-area)" tabIndex={0}>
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
  editor?: { current: TAnalysis | null; isOpen?: boolean; closeButton?: ReactNode };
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
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const userScrollerRef = useRef<HTMLDivElement | null>(null);
  const sampleScrollerRef = useRef<HTMLDivElement | null>(null);
  const searchPanelId = useId();
  const searchInputId = useId();
  const [parent, enableAutoAnimate] = useAutoAnimate();
  const setAnalyzerUserRef = useCallback(
    (node: HTMLDivElement | null) => {
      userScrollerRef.current = node;
      parent(node);
    },
    [parent],
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [previousTab, setPreviousTab] = useState(activeTab);
  if (previousTab !== activeTab) {
    setPreviousTab(activeTab);
    setSearchQuery('');
  }
  const isListOpen = editor?.isOpen ?? true;
  const [previousOpen, setPreviousOpen] = useState(isListOpen);
  if (previousOpen !== isListOpen) {
    setPreviousOpen(isListOpen);
    if (!isListOpen) {
      setIsSearchOpen(false);
      setSearchQuery('');
    }
  }

  const normalizedQuery = isSearchOpen ? normalizeSentenceSearchQuery(searchQuery) : '';
  const closeButton = editor?.closeButton;
  const isDesktopEditor = !!editor && !closeButton;

  useEffect(() => {
    enableAutoAnimate(!normalizedQuery);
  }, [enableAutoAnimate, normalizedQuery]);

  const resetActiveListScroll = () => {
    const scroller = activeTab === 'user' ? userScrollerRef.current : sampleScrollerRef.current;
    if (scroller) scroller.scrollTop = 0;
  };

  const openSearch = () => {
    clearConfirmation.onClose();
    flushSync(() => {
      setIsSearchOpen(true);
    });
    searchInputRef.current?.focus();
  };

  const closeSearch = (restoreFocus = false) => {
    setIsSearchOpen(false);
    setSearchQuery('');
    resetActiveListScroll();
    if (restoreFocus) {
      searchButtonRef.current?.focus();
    }
  };

  const toggleSearch = () => {
    if (isSearchOpen) {
      closeSearch();
    } else {
      openSearch();
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    resetActiveListScroll();
    searchInputRef.current?.focus();
  };

  const handleSearchQueryChange = (nextQuery: string) => {
    const nextNormalizedQuery = normalizeSentenceSearchQuery(nextQuery);
    setSearchQuery(nextQuery);
    if (nextNormalizedQuery !== normalizedQuery) {
      resetActiveListScroll();
    }
  };

  const searchToggleLabel = isSearchOpen ? t('editor.closeSearch') : t('editor.searchSentences');
  const searchButton = (
    <Tooltip label={searchToggleLabel} openDelay={CONTROL_OPEN_POPUP_DELAY}>
      <IconButton
        ref={searchButtonRef}
        type="button"
        variant="ghost"
        colorPalette={isSearchOpen ? 'teal' : 'gray'}
        color={isSearchOpen ? 'teal.fg' : undefined}
        boxSize={11}
        minW={0}
        mb={editor ? '2px' : undefined}
        flexShrink={0}
        position="relative"
        isolation="isolate"
        focusRingOffset="-2px"
        bg="transparent"
        _before={
          isSearchOpen
            ? {
                content: '""',
                position: 'absolute',
                inset: '3px',
                borderRadius: 'md',
                bg: 'teal.subtle',
                pointerEvents: 'none',
                zIndex: -1,
              }
            : undefined
        }
        _hover={{
          bg: 'transparent',
          _before: {
            content: '""',
            position: 'absolute',
            inset: '3px',
            borderRadius: 'md',
            bg: isSearchOpen ? 'teal.muted' : 'bg.muted',
            pointerEvents: 'none',
            zIndex: -1,
          },
        }}
        _icon={{ boxSize: 4 }}
        css={closeButton ? undefined : { '@media (hover: hover) and (pointer: fine)': { w: 10 } }}
        aria-label={searchToggleLabel}
        aria-expanded={isSearchOpen}
        aria-controls={isSearchOpen ? searchPanelId : undefined}
        onClick={toggleSearch}
      >
        <Search aria-hidden />
      </IconButton>
    </Tooltip>
  );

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
        gap={editor ? 1 : 2}
        flexShrink={0}
        flexWrap={editor ? undefined : 'wrap'}
        containerType="inline-size"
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
          minW={editor ? 0 : undefined}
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
              whiteSpace={editor ? 'nowrap' : undefined}
              ref={source === 'user' ? userTabRef : undefined}
              value={source}
              data-indicator-value={source}
              css={
                editor
                  ? {
                      '&[aria-selected=true]::before': { display: 'none' },
                      '@container (max-width: 20.5rem)': {
                        paddingInline: '0.375rem',
                        fontSize: '0.75rem',
                      },
                    }
                  : { '&[aria-selected=true]::before': { display: 'none' } }
              }
              key={source}
            >
              {label}
            </Tabs.Trigger>
          ))}
          <ElasticIndicator value={activeTab} underline />
        </Tabs.List>
        {editor ? (
          <HStack gap={0} flexShrink={0} me={closeButton ? -1.5 : undefined}>
            {searchButton}
            {closeButton}
          </HStack>
        ) : (
          <HStack gap={1} ms="auto" alignSelf="start" flexShrink={0}>
            {activeTab === 'user' && !isSearchOpen && (
              <Button
                ref={clearButtonRef}
                type="button"
                variant="ghost"
                colorPalette="gray"
                size="sm"
                minH={11}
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
            )}
            {searchButton}
          </HStack>
        )}
      </Flex>
      {isSearchOpen && (
        <Box
          as="search"
          id={searchPanelId}
          aria-label={t('editor.searchSentences')}
          data-sentence-search=""
          flexShrink={0}
          pt={editor ? 2.5 : 3}
          pb={editor ? 1.5 : 2}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.stopPropagation();
            closeSearch(true);
          }}
        >
          <VisuallyHidden asChild>
            <label htmlFor={searchInputId}>{t('editor.searchSentences')}</label>
          </VisuallyHidden>
          <InputGroup
            startElement={<Icon as={Search} boxSize={4} color="fg.muted" aria-hidden />}
            endElement={
              searchQuery ? (
                <CloseButton
                  type="button"
                  colorPalette="gray"
                  color="fg.muted"
                  _hover={{ color: 'fg', bg: 'bg.muted' }}
                  size="sm"
                  boxSize={10}
                  minW={10}
                  minH={10}
                  focusRingOffset="-2px"
                  aria-label={t('editor.clearSearch')}
                  onClick={clearSearch}
                >
                  <X aria-hidden />
                </CloseButton>
              ) : undefined
            }
            endElementProps={{ pe: 0.5 }}
          >
            <Input
              ref={searchInputRef}
              id={searchInputId}
              type="search"
              size="md"
              h={11}
              value={searchQuery}
              onChange={(event) => handleSearchQueryChange(event.target.value)}
              placeholder={t('editor.searchPlaceholder')}
              _placeholder={{ fontSize: { base: 'sm', md: 'md' } }}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              css={{
                '&::-webkit-search-cancel-button': { WebkitAppearance: 'none', appearance: 'none' },
                '&::-webkit-search-decoration': { WebkitAppearance: 'none', appearance: 'none' },
              }}
            />
          </InputGroup>
        </Box>
      )}
      <Tabs.ContentGroup
        display={editor ? 'flex' : undefined}
        flexDirection="column"
        minH={0}
        me={closeButton ? -DRAWER_SCROLLBAR_INSET : undefined}
      >
        {tabs.map(({ source }) => {
          const analyses = combinedAnalysisList[source];
          const isCurrentTabFiltering = source === activeTab && normalizedQuery.length > 0;
          const filteredAnalyses = isCurrentTabFiltering
            ? filterAnalysesByQuery(analyses, searchQuery)
            : analyses.map((analysis, originalIndex) => ({ analysis, originalIndex }));
          const hasNoSearchResults =
            isCurrentTabFiltering && analyses.length > 0 && filteredAnalyses.length === 0;
          const scrollerRef = source === 'user' ? userScrollerRef : sampleScrollerRef;
          const contentStack = (
            <Stack
              gap={0}
              separator={<StackSeparator />}
              ref={editor ? undefined : source === 'user' ? setAnalyzerUserRef : sampleScrollerRef}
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
              {hasNoSearchResults && (
                <Stack align="start" px={2} py={3} gap={2}>
                  <Text role="status" color="fg.muted">
                    {t('editor.noSearchResults')}
                  </Text>
                  <Button
                    type="button"
                    colorPalette="gray"
                    size="sm"
                    variant="outline"
                    minH={11}
                    onClick={clearSearch}
                  >
                    {t('editor.clearSearch')}
                  </Button>
                </Stack>
              )}
              {filteredAnalyses.map(({ analysis, originalIndex }) => {
                const path = getSyntaxEditorPath(source, analysis.id, routeLanguage);
                const badge = getBadge(analysis, originalIndex);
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
          );

          return (
            <Tabs.Content
              ref={closeButton ? scrollerRef : undefined}
              value={source}
              p={0}
              pt={editor || isSearchOpen ? 0 : { mdDown: 2 }}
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
              {isDesktopEditor ? (
                <DesktopSentenceScrollArea viewportRef={scrollerRef}>
                  {contentStack}
                </DesktopSentenceScrollArea>
              ) : (
                contentStack
              )}
            </Tabs.Content>
          );
        })}
      </Tabs.ContentGroup>
      {!editor && activeTab === 'user' && (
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
      )}
    </Tabs.Root>
  );
}
