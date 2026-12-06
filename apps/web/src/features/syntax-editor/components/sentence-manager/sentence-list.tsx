import { Box, Flex, Stack, StackSeparator, Tabs } from '@chakra-ui/react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Meh } from 'lucide-react';
import { type ReactNode, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { TextPlaceholder, tokenJoiner } from '@/base';
import { type AnalysisSource, DeletableSentence, type TAnalysis } from '@/features/syntax-editor';
import {
  analysisListBySourceAtom,
  removeUserAnalysisActionAtom,
} from '@/features/syntax-editor/store';
import { getSyntaxEditorPath } from '@/routes';

interface SentenceListProps {
  activeTab: string;
  onTabChange: (value: string) => void;
  editor?: { current: TAnalysis | null; closeButton?: ReactNode };
}

export default function SentenceList({ activeTab, onTabChange, editor }: SentenceListProps) {
  const { t } = useTranslation();
  const tabs: { label: string; source: AnalysisSource }[] = [
    { label: t('editor.userSentences'), source: 'user' },
    { label: t('editor.sampleSentences'), source: 'sample' },
  ];
  const combinedAnalysisList = useAtomValue(analysisListBySourceAtom);
  const removeUserAnalysis = useSetAtom(removeUserAnalysisActionAtom);
  const [parent] = useAutoAnimate();
  const closeButton = editor?.closeButton;
  const maxListHeight = closeButton ? '18.5rem' : '23.5rem';
  const scrollbarInset = closeButton ? 3 : 2;
  const [listHeight, setListHeight] = useState<number>();
  const measureList = useCallback((list: HTMLDivElement | null) => {
    if (!list) return;
    const measure = () => {
      if (list.offsetHeight) setListHeight(list.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  return (
    <Tabs.Root
      value={activeTab}
      onValueChange={({ value }) => onTabChange(value)}
      colorPalette="teal"
      display="flex"
      flexDirection="column"
      minH={0}
    >
      <Flex align="center" gap={2} flexShrink={0}>
        <Tabs.List aria-label={t('editor.sentenceList')} flex={1} flexWrap="wrap">
          {tabs.map(({ label, source }) => (
            <Tabs.Trigger
              minH={11}
              px={editor ? 2 : undefined}
              fontSize={editor ? 'sm' : undefined}
              value={source}
              key={source}
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {closeButton}
      </Flex>
      <Tabs.ContentGroup
        h={editor && listHeight ? `min(${listHeight}px, ${maxListHeight})` : undefined}
        maxH={editor ? maxListHeight : undefined}
        minH={0}
        me={editor ? -scrollbarInset : undefined}
        transition={editor ? 'height 180ms ease-out' : undefined}
        _motionReduce={{ transition: 'none' }}
      >
        {tabs.map(({ source }) => (
          <Tabs.Content
            value={source}
            p={0}
            pt={editor ? 0 : { mdDown: 2 }}
            pe={editor ? scrollbarInset : undefined}
            h={editor ? 'full' : undefined}
            overflowY={editor ? 'auto' : undefined}
            scrollbarGutter={editor ? 'stable' : undefined}
            overscrollBehaviorY={closeButton ? 'contain' : undefined}
            key={source}
          >
            <Stack
              gap={0}
              separator={<StackSeparator />}
              ref={
                editor
                  ? source === activeTab
                    ? measureList
                    : undefined
                  : source === 'user'
                    ? parent
                    : undefined
              }
              pt={editor ? 1 : undefined}
              maxH={editor ? undefined : '29rem'}
              overflowY={editor ? undefined : 'auto'}
            >
              {!combinedAnalysisList[source].length && (
                <TextPlaceholder
                  px={1.5}
                  py={3.5}
                  text={t('editor.noUserSentences')}
                  endIcon={Meh}
                />
              )}
              {combinedAnalysisList[source].map((analysis, index) => {
                const path = getSyntaxEditorPath(source, index);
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
                        state={{ sentenceId: analysis.id }}
                        aria-current={current ? 'page' : undefined}
                        onClick={current ? (event) => event.preventDefault() : undefined}
                        lang="en"
                      >
                        {tokenJoiner(analysis.sentence)}
                      </Link>
                    </Box>
                  );
                }
                return (
                  <DeletableSentence
                    key={analysis.id}
                    editorPath={path}
                    createdAt={analysis.createdAt}
                    sentence={analysis.sentence}
                    hideDeleteButton={source === 'sample'}
                    onDelete={() => removeUserAnalysis(analysis.id)}
                    showGPTBadge={analysis.isAnalyzedByGPT}
                  />
                );
              })}
            </Stack>
          </Tabs.Content>
        ))}
      </Tabs.ContentGroup>
    </Tabs.Root>
  );
}
