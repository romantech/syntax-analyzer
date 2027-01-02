import {
  Box,
  Flex,
  HStack,
  Icon,
  IconButton,
  Image,
  Menu,
  Portal,
  Spinner,
  Text,
} from '@chakra-ui/react';
import { Coffee, Ellipsis, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { matchPath, NavLink, Link as RouterLink, useLocation, useNavigation } from 'react-router';

import { getLanguageFromPathname, localizePath, stripLanguagePrefix } from '@/i18n/languages';
import { analyticsEnabled } from '@/lib/product-analytics';
import { SITE_URLS } from '@/routes/paths';

import { ElasticIndicator } from '../ui/elastic-indicator';
import Tooltip from '../ui/tooltip';
import { LanguageMenu } from './language-menu';

function GithubLineIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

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
  onRegisterSettingsFallback,
}: {
  onSettings: (trigger: HTMLButtonElement | null) => void;
  onRegisterSettingsFallback?: (resolver: () => HTMLElement | null) => void;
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
  const homePath = localizePath(SITE_URLS.ROOT, routeLanguage);
  const navLinks = [
    {
      label: t('nav.home'),
      basePath: SITE_URLS.ROOT,
      path: homePath,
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
      icon: GithubLineIcon,
    },
  ] as const;
  const { theme, setTheme } = useTheme();
  const rowRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [showMobileIcon, setShowMobileIcon] = useState(false);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const nav = navRef.current;
    const actions = actionsRef.current;
    if (!row || !nav || !actions) return;

    // Measure only the persistent controls so hiding the icon cannot change the threshold.
    const update = () => {
      const remaining =
        row.getBoundingClientRect().width -
        nav.getBoundingClientRect().width -
        actions.getBoundingClientRect().width;
      // 28px icon, 4px before it, 8px before Home and at least 8px before the actions.
      setShowMobileIcon(remaining >= 28 + 4 + 8 + 8);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(row);
    observer.observe(nav);
    observer.observe(actions);
    return () => observer.disconnect();
  }, []);

  const settingsRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    onRegisterSettingsFallback?.(() => {
      if (settingsRef.current && settingsRef.current.offsetParent !== null) {
        return settingsRef.current;
      }
      if (moreRef.current && moreRef.current.offsetParent !== null) {
        return moreRef.current;
      }
      return null;
    });
  }, [onRegisterSettingsFallback]);

  const isLight = theme === 'light';
  const ToggleIcon = isLight ? Moon : Sun;
  const themeLabel = isLight ? t('nav.switchToDark') : t('nav.switchToLight');

  return (
    <Box
      as="header"
      position="sticky"
      w="full"
      flexShrink={0}
      top={0}
      p={{ base: 2, lg: 4 }}
      pt={{
        base: 'calc(var(--chakra-spacing-2) + env(safe-area-inset-top, 0px))',
        lg: 'calc(var(--chakra-spacing-4) + env(safe-area-inset-top, 0px))',
      }}
      zIndex="banner"
      backdropFilter="blur(10px)"
      bg={{ base: 'bg', lg: 'bg/80' }}
      borderBottomWidth="1px"
      borderColor="border"
    >
      <HStack ref={rowRef} maxW="8xl" mx="auto" gap={{ base: 0, sm: '4px', md: 2 }} flexWrap="wrap">
        <Flex
          asChild
          display={{ base: 'none', md: 'inline-flex' }}
          align="center"
          gap={1}
          ms={{ md: -3 }}
          me={2}
          px={2}
          minH={{ base: '44px', lg: 10 }}
          borderRadius="md"
          color="fg"
          _hover={{ color: 'teal.fg' }}
          transitionProperty="color"
          transitionDuration="150ms"
          _motionReduce={{ transition: 'none' }}
        >
          <RouterLink to={homePath}>
            <Image src="/icon-192.png" alt="" boxSize={7} />
            <Text
              as="span"
              lang="en"
              fontFamily="brand"
              fontSize="sm"
              fontWeight="extrabold"
              letterSpacing="0.025em"
              textTransform="uppercase"
              lineHeight={1}
              whiteSpace="nowrap"
            >
              Syntax Analyzer
            </Text>
          </RouterLink>
        </Flex>
        {showMobileIcon && (
          <Image
            src="/icon-192.png"
            alt=""
            boxSize="28px"
            ms="4px"
            me={{ base: '8px', sm: '4px' }}
            hideFrom="md"
          />
        )}
        <HStack
          ref={navRef}
          as="nav"
          aria-label={t('nav.main')}
          flexWrap="wrap"
          maxW="full"
          gap={{ base: 'clamp(0px, calc(8vw - 26px), 4px)', sm: 1, md: 2 }}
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
              _motionReduce={{ transition: 'none' }}
              color="fg.muted"
              minW={{ base: '44px', lg: 'auto' }}
              minH={{ base: '44px', lg: 10 }}
              borderRadius="xl"
              fontWeight="semibold"
              fontSize={{ base: '0.875rem', md: '0.9375rem', lg: 'md' }}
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
                  px={{ base: 'clamp(4px, calc(8vw - 22px), 10px)', sm: 2.5, md: 4 }}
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
          ref={actionsRef}
          ms="auto"
          align="center"
          gap={{ base: 0, md: 0.5 }}
          flexShrink={0}
          css={{ _dark: { '& :is(a, button)': { _hover: { bg: 'bg.muted' } } } }}
        >
          <HStack display={{ base: 'none', sm: 'flex' }} gap={{ sm: 0, md: 0.5 }}>
            {externalLinks.map(({ label, href, icon: LinkIcon }) => (
              <Tooltip key={href} label={label} openDelay={300}>
                <IconButton
                  asChild
                  variant="ghost"
                  boxSize={{ base: '44px', lg: 10 }}
                  minW={{ base: '44px', lg: 10 }}
                >
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                    <LinkIcon aria-hidden />
                  </a>
                </IconButton>
              </Tooltip>
            ))}
          </HStack>
          <Box
            display={{ base: 'none', sm: 'block' }}
            w="1px"
            h={4}
            bg="border"
            mx={{ sm: 0.5, md: 1 }}
            aria-hidden
          />
          {analyticsEnabled && (
            <Tooltip label={t('analytics.settings')} openDelay={300}>
              <IconButton
                ref={settingsRef}
                display={{ base: 'none', sm: 'inline-flex' }}
                aria-label={t('analytics.settings')}
                variant="ghost"
                boxSize={{ base: '44px', lg: 10 }}
                minW={{ base: '44px', lg: 10 }}
                onClick={(event) => onSettings(event.currentTarget)}
              >
                <ShieldCheck aria-hidden />
              </IconButton>
            </Tooltip>
          )}
          <LanguageMenu />
          <Tooltip label={themeLabel} openDelay={300}>
            <IconButton
              onClick={() => setTheme(isLight ? 'dark' : 'light')}
              variant="ghost"
              aria-label={themeLabel}
              boxSize={{ base: '44px', lg: 10 }}
              minW={{ base: '44px', lg: 10 }}
            >
              <ToggleIcon aria-hidden />
            </IconButton>
          </Tooltip>
          <Menu.Root positioning={{ placement: 'bottom-end' }} lazyMount>
            <Menu.Trigger asChild>
              <IconButton
                display={{ base: 'inline-flex', sm: 'none' }}
                ref={moreRef}
                aria-label={t('nav.moreLinks')}
                variant="ghost"
                boxSize="44px"
                minW="44px"
              >
                <Ellipsis aria-hidden />
              </IconButton>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content
                  _focusVisible={{
                    '& [data-part="item"][data-highlighted]': {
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
