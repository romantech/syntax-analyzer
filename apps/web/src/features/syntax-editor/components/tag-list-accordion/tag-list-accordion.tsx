import {
  Accordion,
  Heading,
  HStack,
  ScrollArea,
  Tabs,
  Text,
  Wrap,
  WrapItem,
} from '@chakra-ui/react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { type ConstituentWithoutId, SelectableTagButton } from '@/features/syntax-editor';
import { groupedConstituentsByType } from '@/features/syntax-editor/data';

interface TagListAccordionProps extends Accordion.RootProps {
  onKeyboardSelect?: () => void;
  onTagSelect?: (tag: ConstituentWithoutId) => void;
  disabledTagLabels?: readonly string[];
}

export default function TagListAccordion({
  onTagSelect,
  onKeyboardSelect,
  disabledTagLabels,
  ...accordionProps
}: TagListAccordionProps) {
  const { t } = useTranslation();
  const categories = [
    {
      id: 'general',
      label: t('editor.generalTags'),
      desc: t('editor.generalTagsHelp'),
      constituents: groupedConstituentsByType.token,
    },
    {
      id: 'phrase',
      label: t('editor.phraseTags'),
      desc: t('editor.phraseTagsHelp'),
      constituents: groupedConstituentsByType.phrase,
    },
    {
      id: 'clause',
      label: t('editor.clauseTags'),
      desc: t('editor.clauseTagsHelp'),
      constituents: groupedConstituentsByType.clause,
    },
  ];

  const renderTags = (category: (typeof categories)[number]) => (
    <Wrap gap={2}>
      {category.constituents.map((constituent) => (
        <WrapItem key={constituent.label} maxW="full">
          <SelectableTagButton
            constituent={constituent}
            onSelect={onTagSelect}
            onKeyboardSelect={onKeyboardSelect}
            disabled={disabledTagLabels?.includes(constituent.label)}
          />
        </WrapItem>
      ))}
    </Wrap>
  );

  if (onTagSelect) {
    return (
      <Tabs.Root defaultValue="general" colorPalette="teal" fitted>
        <Tabs.List
          aria-label={t('editor.chooseTag')}
          position="sticky"
          top={0}
          bg="bg.overlayPanel"
          zIndex={1}
        >
          {categories.map(({ id, label }) => (
            <Tabs.Trigger
              key={id}
              value={id}
              minH="44px"
              minW={0}
              px={0}
              fontSize="sm"
              whiteSpace="normal"
              overflowWrap="anywhere"
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {categories.map((category) => (
          <Tabs.Content key={category.id} value={category.id}>
            <Text color="fg.muted" fontSize="sm" mb={3}>
              {category.desc}
            </Text>
            {renderTags(category)}
          </Tabs.Content>
        ))}
      </Tabs.Root>
    );
  }

  return (
    <Accordion.Root defaultValue={['general']} collapsible {...accordionProps}>
      {categories.map((category) => (
        <Accordion.Item key={category.id} value={category.id}>
          <Accordion.ItemTrigger py={2}>
            <HStack
              as="span"
              flex="1"
              minW={0}
              textAlign="start"
              overflowWrap="anywhere"
              py={1}
              flexWrap="wrap"
            >
              <Heading as="span" fontSize="lg" lineHeight={1.2}>
                {category.label}
              </Heading>
              <Text as="span" color="fg.muted" fontSize="sm">
                {category.desc}
              </Text>
            </HStack>
            <Accordion.ItemIndicator>
              <ChevronDown size={16} />
            </Accordion.ItemIndicator>
          </Accordion.ItemTrigger>

          <Accordion.ItemContent>
            <Accordion.ItemBody pb={2}>
              {/* Keep the sentence and its first labels in view on shorter desktops. */}
              <ScrollArea.Root
                size="xs"
                variant="always"
                w="auto"
                me="calc(-1 * var(--scrollbar-click-area))"
              >
                <ScrollArea.Viewport
                  maxH="max(10rem, calc(100dvh - 36rem))"
                  pe="var(--scrollbar-click-area)"
                >
                  <ScrollArea.Content flexShrink={0} style={{ minWidth: 0 }} py={1}>
                    {renderTags(category)}
                  </ScrollArea.Content>
                </ScrollArea.Viewport>
                <ScrollArea.Scrollbar orientation="vertical" bg="transparent">
                  <ScrollArea.Thumb />
                </ScrollArea.Scrollbar>
              </ScrollArea.Root>
            </Accordion.ItemBody>
          </Accordion.ItemContent>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
