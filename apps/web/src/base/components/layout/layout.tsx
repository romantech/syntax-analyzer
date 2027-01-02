import { Container, type ContainerProps, Link, VStack } from '@chakra-ui/react';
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
  const [sharingError, setSharingError] = useState<string>();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const settingsFallbackRef = useRef<() => HTMLElement | null>(() => null);
  const openSharing = (trigger: HTMLButtonElement | null) => {
    triggerRef.current = trigger;
    setSharingError(undefined);
    setChoice(readSharing());
  };
  const closeSharing = () => {
    setSharingError(undefined);
    setChoice(undefined);
  };
  const changeSharing = (next: Sharing) => {
    setSharingError(undefined);
    setChoice(next);
  };
  const saveSharing = (value: Sharing, transferAgreed: boolean, { inlineError = false } = {}) => {
    if (setSharing(value, transferAgreed)) {
      showToast({ title: t('analytics.saved'), status: 'success' });
      closeSharing();
      return true;
    }
    const message = t('analytics.storageError');
    if (inlineError) setSharingError(message);
    else showToast({ title: message, status: 'error' });
    return false;
  };
  const resolveFinalFocus = (): HTMLElement | null => {
    if (triggerRef.current?.isConnected) return triggerRef.current;
    return settingsFallbackRef.current() ?? document.getElementById('main-content');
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
      <Link
        href="#main-content"
        srOnly
        zIndex="skipNav"
        bg="bg.overlayPanel"
        color="fg"
        borderColor="teal.accent"
        borderRadius="md"
        fontSize="sm"
        fontWeight="semibold"
        boxShadow="sm"
        _focusVisible={{
          position: 'fixed',
          top: 2,
          insetStart: 2,
          width: 'auto',
          height: 'auto',
          margin: 0,
          px: 4,
          py: 2.5,
          minH: '44px',
          display: 'inline-flex',
          alignItems: 'center',
          overflow: 'visible',
          clip: 'auto',
          whiteSpace: 'nowrap',
          borderWidth: '1px',
        }}
      >
        {t('nav.skipToContent')}
      </Link>
      <Header
        onSettings={openSharing}
        onRegisterSettingsFallback={(resolver) => {
          settingsFallbackRef.current = resolver;
        }}
      />
      <LanguageSuggestionBanner hidden={!!choice} />
      {analyticsEnabled && (
        <SharingBanner
          fitViewport={fitViewport}
          settingsOpen={!!choice}
          onSettings={openSharing}
          onDecline={() => saveSharing('off', false)}
        />
      )}
      {children}
      {analyticsEnabled && (
        <SharingDialog
          choice={choice}
          saveError={sharingError}
          onChange={changeSharing}
          onClose={closeSharing}
          onSave={(value, transferAgreed) =>
            saveSharing(value, transferAgreed, { inlineError: true })
          }
          finalFocusEl={resolveFinalFocus}
        />
      )}
    </VStack>
  );
}

export function Layout(props: ContainerProps & { ref?: Ref<HTMLDivElement> }) {
  return (
    <Container
      as="main"
      id="main-content"
      tabIndex={-1}
      _focus={{ outline: 'none' }}
      maxW="8xl"
      flexGrow={1}
      {...props}
    />
  );
}
