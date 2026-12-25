import { ChakraProvider } from '@chakra-ui/react';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { LucideProvider } from 'lucide-react';
import { ThemeProvider } from 'next-themes';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import '@/i18n';

import {
  analyticsEnabled,
  syncPage,
  syncSharingBannerRoute,
  trackException,
} from '@/lib/product-analytics';
import { ConfiguredQueryProvider } from '@/lib/react-query';
import { AppToaster } from '@/lib/toast';
import { redactPageUrl } from '@/lib/vercel-analytics';
import { router } from '@/routes';
import { system } from '@/theme';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root was not found.');
}

if (analyticsEnabled) {
  router.subscribe(({ location, navigation }) => {
    syncSharingBannerRoute(location.pathname, navigation.state === 'idle');
    if (navigation.state === 'idle') syncPage();
  });
}

createRoot(rootElement, {
  onCaughtError: analyticsEnabled ? (error) => trackException(error, true) : undefined,
}).render(
  <StrictMode>
    <Analytics beforeSend={redactPageUrl} />
    <SpeedInsights beforeSend={redactPageUrl} />
    <ChakraProvider value={system}>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem={false}
        storageKey="chakra-ui-color-mode"
      >
        <LucideProvider size={20} strokeWidth={1.75}>
          <ConfiguredQueryProvider>
            <ReactQueryDevtools initialIsOpen={false} position="bottom" />
            <RouterProvider router={router} />
          </ConfiguredQueryProvider>
          <AppToaster />
        </LucideProvider>
      </ThemeProvider>
    </ChakraProvider>
  </StrictMode>,
);
