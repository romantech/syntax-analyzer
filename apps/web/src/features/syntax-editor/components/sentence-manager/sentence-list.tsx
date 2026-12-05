import { Stack, StackSeparator, Tabs } from '@chakra-ui/react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { TbMoodEmpty } from 'react-icons/tb';
import { TextPlaceholder } from '@/base';
import { type AnalysisSource, DeletableSentence } from '@/features/syntax-editor';
import {
  analysisListBySourceAtom,
  removeUserAnalysisActionAtom,
} from '@/features/syntax-editor/store';
import { getSyntaxEditorPath } from '@/routes';

interface SentenceListProps {
  activeTab: string;
  onTabChange: (value: string) => void;
}

export default function SentenceList({ activeTab, onTabChange }: SentenceListProps) {
  const { t } = useTranslation();
  const tabs: { label: string; source: AnalysisSource }[] = [
    { label: t('editor.userSentences'), source: 'user' },
    { label: t('editor.sampleSentences'), source: 'sample' },
  ];
  const combinedAnalysisList = useAtomValue(analysisListBySourceAtom);
  const removeUserAnalysis = useSetAtom(removeUserAnalysisActionAtom);
  const [parent] = useAutoAnimate();

  return (
    <Tabs.Root
      value={activeTab}
      onValueChange={({ value }) => onTabChange(value)}
      colorPalette="teal"
    >
      <Tabs.List aria-label={t('editor.sentenceList')} flexWrap="wrap">
        {tabs.map(({ label, source }) => (
          <Tabs.Trigger minH={11} value={source} key={source}>
            {label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(({ source }) => (
        <Tabs.Content value={source} p={0} key={source}>
          <Stack
            gap={0}
            separator={<StackSeparator />}
            ref={source === 'user' ? parent : undefined}
            maxH="29rem"
            overflowY="auto"
          >
            {!combinedAnalysisList[source].length && (
              <TextPlaceholder
                px={1.5}
                py={3.5}
                text={t('editor.noUserSentences')}
                endIcon={TbMoodEmpty}
              />
            )}
            {combinedAnalysisList[source].map((analysis, index) => (
              <DeletableSentence
                key={analysis.id}
                editorPath={getSyntaxEditorPath(source, index)}
                createdAt={analysis.createdAt}
                sentence={analysis.sentence}
                hideDeleteButton={source === 'sample'}
                onDelete={() => removeUserAnalysis(analysis.id)}
                showGPTBadge={analysis.isAnalyzedByGPT}
              />
            ))}
          </Stack>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
