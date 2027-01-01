import { Button, Card, CloseButton, Drawer, Icon, Portal, VisuallyHidden } from '@chakra-ui/react';
import { useAtomValue } from 'jotai';
import { List, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { selectedAnalysisAtom } from '@/features/syntax-editor/store';
import type { AnalysisSource } from '@/features/syntax-editor/types/analysis';
import SentenceList from './sentence-list';

interface EditorSentenceListProps {
  source?: AnalysisSource;
  isTapMode?: boolean;
}

export default function EditorSentenceList({ source, isTapMode = false }: EditorSentenceListProps) {
  const { t } = useTranslation();
  const { key } = useLocation();
  const current = useAtomValue(selectedAnalysisAtom);
  const [activeTab, setActiveTab] = useState(source === 'user' ? 'user' : 'sample');
  const [drawerLocation, setDrawerLocation] = useState<string | null>(null);
  const open = drawerLocation === key;

  useEffect(() => {
    if (drawerLocation && drawerLocation !== key) setDrawerLocation(null);
  }, [drawerLocation, key]);

  if (!isTapMode) {
    return (
      <Card.Root variant="outline" p="14px">
        <SentenceList activeTab={activeTab} onTabChange={setActiveTab} editor={{ current }} />
      </Card.Root>
    );
  }

  return (
    <Drawer.Root
      open={open}
      onOpenChange={({ open }) => setDrawerLocation(open ? key : null)}
      onEscapeKeyDown={(event) => {
        if (event.target instanceof HTMLElement && event.target.closest('[data-sentence-search]')) {
          event.preventDefault();
        }
      }}
      placement="bottom"
      restoreFocus
    >
      <Drawer.Trigger asChild>
        <Button
          variant="ghost"
          minH={11}
          size="sm"
          gap={1.5}
          px={1.5}
          me={-1.5}
          ms="auto"
          flexShrink={0}
        >
          <Icon as={List} boxSize={4} aria-hidden />
          {t('editor.sentenceList')}
        </Button>
      </Drawer.Trigger>
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content
            borderTopRadius="xl"
            maxH="85dvh"
            bg="bg.overlayPanel"
            pt={2}
            pl="calc(var(--chakra-spacing-3) + env(safe-area-inset-left, 0px))"
            pr="calc(var(--chakra-spacing-3) + env(safe-area-inset-right, 0px))"
            pb="calc(var(--chakra-spacing-2) + env(safe-area-inset-bottom, 0px))"
          >
            <VisuallyHidden asChild>
              <Drawer.Title>{t('editor.sentenceList')}</Drawer.Title>
            </VisuallyHidden>
            <SentenceList
              activeTab={activeTab}
              onTabChange={setActiveTab}
              editor={{
                current,
                isOpen: open,
                closeButton: (
                  <Drawer.CloseTrigger asChild>
                    <CloseButton
                      position="static"
                      boxSize={11}
                      mb="2px"
                      aria-label={t('common.close')}
                    >
                      <X />
                    </CloseButton>
                  </Drawer.CloseTrigger>
                ),
              }}
            />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
