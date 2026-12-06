import { Button, Card, CloseButton, Drawer, Portal, VisuallyHidden } from '@chakra-ui/react';
import { useAtomValue } from 'jotai';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { matchPath, useBlocker, useLocation, useParams } from 'react-router';

import { ConfirmModal } from '@/base';
import { isSegmentTouchedAtom, selectedAnalysisAtom } from '@/features/syntax-editor/store';
import { SITE_URLS } from '@/routes/paths';
import SentenceList from './sentence-list';

export default function EditorSentenceList({ isTapMode = false }: { isTapMode?: boolean }) {
  const { t } = useTranslation();
  const { source } = useParams();
  const { key } = useLocation();
  const current = useAtomValue(selectedAnalysisAtom);
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const [activeTab, setActiveTab] = useState(source === 'user' ? 'user' : 'sample');
  const [drawerLocation, setDrawerLocation] = useState<string | null>(null);
  const open = drawerLocation === key;

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isTouched &&
      !!matchPath(SITE_URLS.EDITOR.EDIT, nextLocation.pathname) &&
      (currentLocation.pathname !== nextLocation.pathname || !!nextLocation.state?.sentenceId),
  );

  useEffect(() => {
    if (drawerLocation && drawerLocation !== key) setDrawerLocation(null);
  }, [drawerLocation, key]);

  const confirmation = (
    <ConfirmModal
      isOpen={blocker.state === 'blocked'}
      onClose={() => blocker.reset?.()}
      onConfirm={() => blocker.proceed?.()}
      headerContent={t('editor.switchSentence')}
      bodyContent={t('editor.switchSentenceConfirm')}
      confirmLabel={t('editor.switchSentenceAction')}
      destructive
    />
  );

  if (!isTapMode) {
    return (
      <Card.Root variant="outline" p={3}>
        <SentenceList activeTab={activeTab} onTabChange={setActiveTab} editor={{ current }} />
        {confirmation}
      </Card.Root>
    );
  }

  return (
    <Drawer.Root
      open={open}
      onOpenChange={({ open }) => setDrawerLocation(open ? key : null)}
      placement="bottom"
      restoreFocus
    >
      <Drawer.Trigger asChild>
        <Button variant="ghost" minH={11} size="sm" px={2} ms="auto" flexShrink={0}>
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
                closeButton: (
                  <Drawer.CloseTrigger asChild>
                    <CloseButton position="static" boxSize={11} aria-label={t('common.close')}>
                      <X />
                    </CloseButton>
                  </Drawer.CloseTrigger>
                ),
              }}
            />
            {open && confirmation}
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
      {!open && confirmation}
    </Drawer.Root>
  );
}
