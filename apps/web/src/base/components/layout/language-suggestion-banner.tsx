import { CloseButton, Flex, Icon, Link, Text } from '@chakra-ui/react';
import { Languages, X } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useLocation } from 'react-router';

import { changeLanguage, getActiveLanguage, readStoredLanguage } from '@/i18n';
import {
  getSuggestedLanguage,
  LANGUAGE_SUGGESTION_DISMISSED_KEY,
  localizePath,
} from '@/i18n/languages';
import { shouldShowSharingBanner, subscribeToSharing } from '@/lib/product-analytics';

const TAP_MODE_QUERY = '@media (max-width: 61.99em), (pointer: coarse)';

function readDismissed() {
  try {
    return window.localStorage.getItem(LANGUAGE_SUGGESTION_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function LanguageSuggestionBanner({ hidden }: { hidden?: boolean }) {
  const { t, i18n } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const [dismissed, setDismissed] = useState(readDismissed);
  const sharingVisible = useSyncExternalStore(subscribeToSharing, shouldShowSharingBanner);

  const activeLanguage = getActiveLanguage(i18n);
  const browserLanguages = typeof navigator === 'undefined' ? [] : navigator.languages;
  const suggestedLanguage = getSuggestedLanguage(
    activeLanguage,
    readStoredLanguage(),
    dismissed,
    browserLanguages,
  );

  if (hidden || sharingVisible || !suggestedLanguage) return null;

  const targetPath = localizePath(pathname, suggestedLanguage);
  const targetUrl = `${targetPath}${search}${hash}`;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(LANGUAGE_SUGGESTION_DISMISSED_KEY, '1');
    } catch {
      // Keep the banner hidden for this session even if storage writes are blocked.
    }
  };

  return (
    <Flex
      as="aside"
      lang={suggestedLanguage}
      aria-label={t('nav.languageSuggestionLabel', { lng: suggestedLanguage })}
      flexShrink={0}
      w="full"
      bg="bg.overlayPanel"
      borderBottomWidth="1px"
      borderColor="border"
      px={{ base: 3, lg: 4 }}
      py={{ base: 1.5, lg: 2 }}
      css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
    >
      <Flex maxW="8xl" w="full" mx="auto" align="center" justify="center" gap={{ base: 2, sm: 3 }}>
        <Flex
          align="center"
          justify="center"
          gap={{ base: 2, sm: 2.5 }}
          flex={1}
          minW={0}
          flexWrap="wrap"
        >
          <Icon as={Languages} color="teal.fg" boxSize={4} flexShrink={0} aria-hidden />
          <Text fontSize="sm" lineHeight="short">
            {t('nav.languageSuggestionMessage', { lng: suggestedLanguage })}
          </Text>
          <Link
            asChild
            color="teal.fg"
            fontSize="sm"
            fontWeight="semibold"
            whiteSpace="nowrap"
            display="inline-flex"
            alignItems="center"
            borderRadius="md"
            px={{ base: 2, lg: 1 }}
            minH={{ base: '44px', lg: 8 }}
            my={{ base: -1.5, lg: -1 }}
            _hover={{ textDecoration: 'underline' }}
            css={{
              [TAP_MODE_QUERY]: {
                minH: '44px',
                px: 2,
                my: '-6px',
              },
            }}
          >
            <RouterLink
              to={targetUrl}
              state={{ persistLanguage: true }}
              hrefLang={suggestedLanguage}
              onClick={
                targetPath === pathname ? () => changeLanguage(suggestedLanguage) : undefined
              }
            >
              {t('nav.languageSuggestionSwitch', { lng: suggestedLanguage })}
            </RouterLink>
          </Link>
        </Flex>
        <CloseButton
          size="sm"
          flexShrink={0}
          my={-1}
          me={{ base: -1, lg: 0 }}
          color="fg"
          _hover={{ bg: 'blackAlpha.100', _dark: { bg: 'whiteAlpha.100' } }}
          _active={{ bg: 'blackAlpha.200', _dark: { bg: 'whiteAlpha.200' } }}
          _icon={{ boxSize: 4 }}
          css={{
            [TAP_MODE_QUERY]: {
              boxSize: '44px',
              minW: '44px',
              minH: '44px',
              my: '-6px',
              me: '-8px',
            },
          }}
          aria-label={t('nav.languageSuggestionDismiss', { lng: suggestedLanguage })}
          onClick={dismiss}
        >
          <X aria-hidden />
        </CloseButton>
      </Flex>
    </Flex>
  );
}
