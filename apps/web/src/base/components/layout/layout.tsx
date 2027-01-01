import { Container, type ContainerProps, VStack } from '@chakra-ui/react';
import { type PropsWithChildren, type Ref, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { analyticsEnabled, readSharing, type Sharing, setSharing } from '@/lib/product-analytics';
import { showToast } from '@/lib/toast';

import { Header } from './header';
import { LanguageSuggestionBanner } from './language-suggestion-banner';
import { SharingBanner } from './sharing-banner';
import { SharingDialog } from './sharing-dialog';

export function AppLayout({ children, fitViewport }: PropsWithChildren<{ fitViewport?: boolean }>) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<Sharing>();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const openSharing = (trigger: HTMLButtonElement | null) => {
    triggerRef.current = trigger;
    setChoice(readSharing());
  };
  const saveSharing = (value: Sharing, transferAgreed: boolean) => {
    if (setSharing(value, transferAgreed)) {
      showToast({ title: t('analytics.saved'), status: 'success' });
    } else {
      showToast({ title: t('analytics.storageError'), status: 'error' });
    }
    setChoice(undefined);
  };

  return (
    <VStack
      minH="100vh"
      h={fitViewport ? '100vh' : undefined}
      css={{
        '@supports (height: 100dvh)': {
          minH: '100dvh',
          h: fitViewport ? '100dvh' : undefined,
        },
      }}
      gap={0}
    >
      <Header onSettings={openSharing} />
      {children}
      <LanguageSuggestionBanner hidden={!!choice} />
      {analyticsEnabled && (
        <>
          <SharingBanner
            fitViewport={fitViewport}
            settingsOpen={!!choice}
            onSettings={openSharing}
            onDecline={() => saveSharing('off', false)}
          />
          <SharingDialog
            choice={choice}
            onChange={setChoice}
            onClose={() => setChoice(undefined)}
            onSave={saveSharing}
            finalFocusEl={() => triggerRef.current}
          />
        </>
      )}
    </VStack>
  );
}

export function Layout(props: ContainerProps & { ref?: Ref<HTMLDivElement> }) {
  return <Container as="main" maxW="8xl" flexGrow={1} {...props} />;
}
