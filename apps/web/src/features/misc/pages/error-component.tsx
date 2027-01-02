import { Badge, Button, Heading, HStack, Text, VStack } from '@chakra-ui/react';
import type { FallbackProps } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, Link, useLocation, useRouteError } from 'react-router';

import { Layout } from '@/base';
import { getLanguageFromPathname, localizePath } from '@/i18n/languages';
import { SITE_URLS } from '@/routes/paths';

const preloadErrors = new WeakSet<Error>();

window.addEventListener('vite:preloadError', (event) => {
  const { payload } = event as Event & { payload: unknown };
  if (payload instanceof Error) preloadErrors.add(payload);
});

export default function ErrorComponent({ resetErrorBoundary, error }: Partial<FallbackProps>) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const routerError = useRouteError();
  const caughtError = error ?? routerError;
  const isPreloadError = caughtError instanceof Error && preloadErrors.has(caughtError);
  const isRouteError = isRouteErrorResponse(routerError);
  const isNotFound = isRouteError && routerError.status === 404;
  const homePath = localizePath(SITE_URLS.ROOT, getLanguageFromPathname(pathname));

  let statusCode: number | undefined;
  let headingText: string = t('common.errorHeading');
  let errorMessage: string = t('common.genericError');
  let primaryAction: (() => void) | undefined =
    resetErrorBoundary ?? (() => window.location.reload());
  let primaryLabel: string = t('common.tryAgain');

  if (isPreloadError) {
    errorMessage = t('common.reloadError');
    primaryAction = () => window.location.reload();
    primaryLabel = t('common.reload');
  } else if (isRouteError) {
    statusCode = routerError.status;
    if (isNotFound) {
      headingText = t('common.notFoundHeading');
      errorMessage = t('common.notFoundDescription');
      primaryAction = undefined;
      primaryLabel = t('common.goHome');
    } else if (routerError.statusText) {
      errorMessage = routerError.statusText;
    }
  }

  return (
    <Layout
      display="flex"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
      py={12}
      flexGrow={1}
    >
      <VStack
        w="full"
        maxW="md"
        gap={4}
        textAlign="center"
        css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
      >
        {statusCode !== undefined && (
          <Badge
            colorPalette="teal"
            variant="subtle"
            px={2.5}
            py={1}
            fontSize="sm"
            fontVariantNumeric="tabular-nums"
          >
            {statusCode}
          </Badge>
        )}
        <Heading
          as="h1"
          fontSize={{ base: '2xl', md: '4xl' }}
          fontWeight="extrabold"
          lineHeight={1.2}
          textWrap="balance"
        >
          {headingText}
        </Heading>
        <Text
          lang={isRouteError && !isNotFound ? 'en' : undefined}
          fontSize={{ base: 'md', md: 'lg' }}
          color="fg.muted"
          lineHeight="base"
          textAlign="center"
          textWrap="balance"
        >
          {errorMessage}
        </Text>
        <HStack mt={2} gap={3} flexWrap="wrap" justify="center" w="full">
          {primaryAction ? (
            <>
              <Button
                variant="solid"
                colorPalette="teal"
                minH="44px"
                px={6}
                _light={{
                  bg: 'teal.action',
                  color: 'white',
                  _hover: {
                    bg: 'color-mix(in srgb, {colors.teal.action} 80%, {colors.teal.700})',
                  },
                }}
                _dark={{ bg: 'teal.accent', color: 'teal.950', _hover: { bg: 'teal.400' } }}
                onClick={primaryAction}
              >
                {primaryLabel}
              </Button>
              <Button asChild variant="outline" minH="44px" px={5}>
                <Link to={homePath} onClick={() => resetErrorBoundary?.()}>
                  {t('common.goHome')}
                </Link>
              </Button>
            </>
          ) : (
            <Button
              asChild
              variant="solid"
              colorPalette="teal"
              minH="44px"
              px={6}
              _light={{
                bg: 'teal.action',
                color: 'white',
                _hover: {
                  bg: 'color-mix(in srgb, {colors.teal.action} 80%, {colors.teal.700})',
                },
              }}
              _dark={{ bg: 'teal.accent', color: 'teal.950', _hover: { bg: 'teal.400' } }}
            >
              <Link to={homePath} replace onClick={() => resetErrorBoundary?.()}>
                {primaryLabel}
              </Link>
            </Button>
          )}
        </HStack>
      </VStack>
    </Layout>
  );
}
