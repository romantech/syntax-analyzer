import { ChakraProvider } from '@chakra-ui/react';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { MotionConfig } from 'framer-motion';
import { LucideProvider } from 'lucide-react';
import { ThemeProvider, useTheme } from 'next-themes';
import { StrictMode, useEffect, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import i18n, { changeLanguage, getActiveLanguage } from '@/i18n';
import { DEFAULT_LANGUAGE, getLanguageFromPathname } from '@/i18n/languages';
import {
  analyticsEnabled,
  syncPage,
  syncSharingBannerRoute,
  trackException,
} from '@/lib/product-analytics';
import { ConfiguredQueryProvider } from '@/lib/react-query';
import { syncDocumentSeo } from '@/lib/seo';
import { AppToaster } from '@/lib/toast';
import { redactPageUrl } from '@/lib/vercel-analytics';
import { router } from '@/routes';
import { system } from '@/theme';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root was not found.');
}

let previousPathLanguage = getLanguageFromPathname(router.state.location.pathname);

function shouldPersistNavigationLanguage(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    'persistLanguage' in state &&
    state.persistLanguage === true
  );
}

router.subscribe(({ location, navigation }) => {
  const pathLanguage = getLanguageFromPathname(location.pathname);
  const persist = shouldPersistNavigationLanguage(location.state);
  if (pathLanguage && (pathLanguage !== getActiveLanguage(i18n) || persist)) {
    changeLanguage(pathLanguage, { persist });
  } else if (!pathLanguage && (previousPathLanguage !== null || persist)) {
    changeLanguage(DEFAULT_LANGUAGE, { persist });
  }
  previousPathLanguage = pathLanguage;

  if (navigation.state === 'idle') {
    syncDocumentSeo(location.pathname, getActiveLanguage(i18n));
  }

  if (analyticsEnabled) {
    syncSharingBannerRoute(location.pathname, navigation.state === 'idle');
    if (navigation.state === 'idle') syncPage();
  }
});

syncDocumentSeo(router.state.location.pathname, getActiveLanguage(i18n));

if ('serviceWorker' in navigator) {
  const registerServiceWorker = () => {
    try {
      const swUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
      void navigator.serviceWorker.register(swUrl, { scope: '/' }).catch(() => {});
    } catch {
      // Offline caching is optional when a browser restricts service workers.
    }
  };
  if (document.readyState === 'complete') registerServiceWorker();
  else window.addEventListener('load', registerServiceWorker, { once: true });
}

declare global {
  interface Window {
    __clearAppBootGuard?: () => void;
  }
}

function BootGuardCleanup() {
  useLayoutEffect(() => {
    window.__clearAppBootGuard?.();
    document.documentElement.classList.remove('app-booting');
    delete document.documentElement.dataset.seoHome;
  }, []);

  return null;
}

function ThemeColorSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (!themeColor) return;
    themeColor.setAttribute('content', resolvedTheme === 'light' ? '#ffffff' : '#111111');
  }, [resolvedTheme]);

  return null;
}

createRoot(rootElement, {
  onCaughtError: analyticsEnabled
    ? (error) => trackException(error, true, { mechanism: 'react' })
    : undefined,
}).render(
  <StrictMode>
    <BootGuardCleanup />
    <Analytics beforeSend={redactPageUrl} />
    <SpeedInsights beforeSend={redactPageUrl} />
    <ChakraProvider value={system}>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem={false}
        storageKey="chakra-ui-color-mode"
      >
        <ThemeColorSync />
        <MotionConfig reducedMotion="user">
          <LucideProvider size={20} strokeWidth={1.75}>
            <ConfiguredQueryProvider>
              <ReactQueryDevtools initialIsOpen={false} position="bottom" />
              <RouterProvider router={router} />
            </ConfiguredQueryProvider>
            <AppToaster />
          </LucideProvider>
        </MotionConfig>
      </ThemeProvider>
    </ChakraProvider>
  </StrictMode>,
);
