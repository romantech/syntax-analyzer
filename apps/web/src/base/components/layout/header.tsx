import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Menu,
  Portal,
  Spinner,
} from '@chakra-ui/react';
import { Coffee, Ellipsis, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BsGithub } from 'react-icons/bs';
import { matchPath, NavLink, useLocation, useNavigation } from 'react-router';

import { getLanguageFromPathname, localizePath, stripLanguagePrefix } from '@/i18n/languages';
import { analyticsEnabled } from '@/lib/product-analytics';
import { SITE_URLS } from '@/routes/paths';

import { ElasticIndicator } from '../ui/elastic-indicator';
import { LanguageMenu } from './language-menu';

function EditorTabSpinner() {
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    const timeout = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(timeout);
  }, []);

  return visible ? (
    <Spinner
      data-testid="editor-tab-spinner"
      aria-hidden
      size="xs"
      position="absolute"
      insetEnd={{ base: 0, sm: '-4' }}
      top={{ base: '-1', sm: 'auto' }}
      pointerEvents="none"
      _motionReduce={{ animation: 'none' }}
    />
  ) : null;
}

export function Header({
  onSettings,
}: {
  onSettings: (trigger: HTMLButtonElement | null) => void;
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const routeLanguage = getLanguageFromPathname(pathname);
  const basePath = stripLanguagePrefix(pathname);
  const editorRoute = !!matchPath(SITE_URLS.EDITOR.EDIT, basePath);
  const analyzerMatch =
    basePath === SITE_URLS.ANALYZER.ROOT || basePath.startsWith(`${SITE_URLS.ANALYZER.ROOT}/`);
  const editorPattern = { path: SITE_URLS.EDITOR.ROOT, end: false };
  const editorMatch = !!matchPath(editorPattern, basePath);
  const navigation = useNavigation();
  const isEditorPending =
    !editorMatch &&
    !!navigation.location &&
    !!matchPath(editorPattern, stripLanguagePrefix(navigation.location.pathname));
  const homeMatch = basePath === SITE_URLS.ROOT;
  const activeTab = homeMatch
    ? SITE_URLS.ROOT
    : analyzerMatch
      ? SITE_URLS.ANALYZER.ROOT
      : editorMatch
        ? SITE_URLS.EDITOR.ROOT
        : null;
  const navLinks = [
    {
      label: t('nav.home'),
      basePath: SITE_URLS.ROOT,
      path: localizePath(SITE_URLS.ROOT, routeLanguage),
    },
    {
      label: t('nav.analyzer'),
      basePath: SITE_URLS.ANALYZER.ROOT,
      path: localizePath(SITE_URLS.ANALYZER.ROOT, routeLanguage),
    },
    {
      label: t('nav.editor'),
      basePath: SITE_URLS.EDITOR.ROOT,
      path: localizePath(SITE_URLS.EDITOR.ROOT, routeLanguage),
    },
  ] as const;

  const externalLinks = [
    {
      label: t('nav.donate'),
      href: 'https://www.buymeacoffee.com/colorfilter',
      icon: Coffee,
    },
    {
      label: t('nav.github'),
      href: 'https://github.com/romantech/syntax-analyzer',
      icon: BsGithub,
    },
  ] as const;
  const { theme, setTheme } = useTheme();
  const moreRef = useRef<HTMLButtonElement>(null);

  const ToggleIcon = theme === 'light' ? Moon : Sun;

  return (
    <Box
      as="nav"
      aria-label={t('nav.main')}
      position={{ base: 'sticky', lg: homeMatch ? 'fixed' : 'sticky' }}
      w="full"
      flexShrink={0}
      top={0}
      p={{ base: 2, lg: 4 }}
      pt={{
        base: 'calc(var(--chakra-spacing-2) + env(safe-area-inset-top, 0px))',
        lg: 'calc(var(--chakra-spacing-4) + env(safe-area-inset-top, 0px))',
      }}
      zIndex={10}
      backdropFilter="blur(10px)"
      bg={{ base: 'bg', lg: 'bg/80' }}
      boxShadow="sm"
    >
      <HStack maxW="8xl" mx="auto" gap={{ base: 0, sm: 2 }} flexWrap="wrap">
        <HStack
          flexWrap="wrap"
          maxW="full"
          gap={{ base: 'clamp(0px, calc(8vw - 26px), 4px)', sm: 2 }}
          position="relative"
          isolation="isolate"
        >
          <ElasticIndicator value={activeTab} />
          {navLinks.map(({ label, basePath: itemBasePath, path }) => (
            <Flex
              asChild
              key={itemBasePath}
              align="center"
              justify="center"
              transitionProperty="color"
              transitionDuration="0.3s"
              color="fg.muted"
              minW={{ base: '44px', lg: 'auto' }}
              minH={{ base: '44px', lg: 10 }}
              borderRadius="xl"
              fontWeight="semibold"
              fontSize={{ base: '0.875rem', sm: '0.9375rem', lg: 'md' }}
              lineHeight={{ base: '1.25rem', lg: 'base' }}
              _hover={{
                '&:not([aria-current=page], [aria-busy=true])': { color: 'fg' },
              }}
              _currentPage={{ color: 'fg' }}
              css={{
                '&[aria-busy=true]': { color: 'teal.fg', '& > span': { bg: 'teal.subtle' } },
              }}
            >
              <NavLink
                to={itemBasePath === SITE_URLS.EDITOR.ROOT && editorRoute ? pathname : path}
                end={itemBasePath === SITE_URLS.ROOT}
                aria-busy={(itemBasePath === SITE_URLS.EDITOR.ROOT && isEditorPending) || undefined}
              >
                <Box
                  as="span"
                  data-indicator-value={itemBasePath}
                  position="relative"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  minW={{ base: '44px', lg: 'auto' }}
                  minH={{ base: '40px', lg: 10 }}
                  px={{ base: 'clamp(4px, calc(8vw - 22px), 12px)', sm: 4 }}
                  py={{ base: '4px', lg: 2 }}
                  borderRadius="xl"
                >
                  {label}
                  {itemBasePath === SITE_URLS.EDITOR.ROOT && isEditorPending && (
                    <EditorTabSpinner />
                  )}
                </Box>
              </NavLink>
            </Flex>
          ))}
        </HStack>
        <Flex
          ms="auto"
          align="center"
          gap={0}
          flexShrink={0}
          css={{ _dark: { '& :is(a, button)': { _hover: { bg: 'bg.muted' } } } }}
        >
          <Flex display={{ base: 'none', sm: 'flex' }}>
            {analyticsEnabled && (
              <IconButton
                aria-label={t('analytics.settings')}
                title={t('analytics.settings')}
                variant="ghost"
                onClick={(event) => onSettings(event.currentTarget)}
              >
                <ShieldCheck />
              </IconButton>
            )}
            {externalLinks.map(({ label, href, icon }) => (
              <Button key={href} asChild variant="ghost">
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                  <Icon as={icon} boxSize={icon === BsGithub ? '1.2rem' : 5} aria-hidden />
                </a>
              </Button>
            ))}
          </Flex>
          <LanguageMenu />
          <Button
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            variant="ghost"
            aria-label={t('nav.toggleTheme')}
            minW={{ base: '44px', lg: 10 }}
            minH={{ base: '44px', lg: 10 }}
            px={{ base: 0, sm: 4 }}
          >
            <ToggleIcon />
          </Button>
          <Menu.Root positioning={{ placement: 'bottom-end' }} lazyMount>
            <Menu.Trigger asChild>
              <IconButton
                display={{ base: 'inline-flex', sm: 'none' }}
                ref={moreRef}
                aria-label={t('nav.moreLinks')}
                variant="ghost"
                boxSize="44px"
              >
                <Ellipsis />
              </IconButton>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content
                  _focusVisible={{
                    '& [data-highlighted]': {
                      outline: '2px solid',
                      outlineColor: 'colorPalette.focusRing',
                      outlineOffset: '-2px',
                    },
                  }}
                >
                  {analyticsEnabled && (
                    <Menu.Item
                      value="analytics"
                      minH="44px"
                      onSelect={() => onSettings(moreRef.current)}
                    >
                      <Icon as={ShieldCheck} boxSize={4} aria-hidden />
                      {t('analytics.settings')}
                    </Menu.Item>
                  )}
                  {externalLinks.map(({ label, href, icon: LinkIcon }) => (
                    <Menu.Item key={href} value={href} asChild minH="44px">
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        <Icon as={LinkIcon} boxSize={4} aria-hidden />
                        {label}
                      </a>
                    </Menu.Item>
                  ))}
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
        </Flex>
      </HStack>
    </Box>
  );
}
