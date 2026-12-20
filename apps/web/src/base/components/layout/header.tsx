import {
  Box,
  Button,
  Checkbox,
  Flex,
  HStack,
  Icon,
  IconButton,
  Menu,
  Portal,
  Spacer,
  Spinner,
} from '@chakra-ui/react';
import { Coffee, Ellipsis, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BsGithub } from 'react-icons/bs';
import { matchPath, NavLink, useLocation, useMatch, useNavigation } from 'react-router';

import { analyticsEnabled, readSharing, type Sharing, setSharing } from '@/lib/product-analytics';
import { showToast } from '@/lib/toast';
import { SITE_URLS } from '@/routes/paths';

import ConfirmModal from '../modal/confirm-modal';
import { ElasticIndicator } from '../ui/elastic-indicator';
import { LanguageMenu } from './language-menu';
import { SharingBanner } from './sharing-banner';

function EditorTabSpinner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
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

export function Header() {
  const { t } = useTranslation();
  const editorRoute = useMatch(SITE_URLS.EDITOR.EDIT);
  const analyzerMatch = useMatch({ path: SITE_URLS.ANALYZER.ROOT, end: false });
  const editorPattern = { path: SITE_URLS.EDITOR.ROOT, end: false };
  const editorMatch = useMatch(editorPattern);
  const navigation = useNavigation();
  const isEditorPending =
    !editorMatch &&
    !!navigation.location &&
    !!matchPath(editorPattern, navigation.location.pathname);
  const homeMatch = useMatch(SITE_URLS.ROOT);
  const activeTab =
    homeMatch?.pattern.path ?? analyzerMatch?.pattern.path ?? editorMatch?.pattern.path ?? null;
  const navLinks = [
    { label: t('nav.home'), path: SITE_URLS.ROOT },
    { label: t('nav.analyzer'), path: SITE_URLS.ANALYZER.ROOT },
    { label: t('nav.editor'), path: SITE_URLS.EDITOR.ROOT },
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
  const { pathname } = useLocation();
  const { theme, setTheme } = useTheme();
  const [choice, setChoice] = useState<Sharing>();
  const openSharing = () => setChoice(readSharing());
  const saveSharing = (value: Sharing) => {
    if (setSharing(value)) {
      showToast({ title: t('analytics.saved'), status: 'success' });
    } else {
      showToast({ title: t('analytics.storageError'), status: 'error' });
    }
    setChoice(undefined);
  };

  const ToggleIcon = theme === 'light' ? Moon : Sun;

  return (
    <Box
      as="nav"
      aria-label={t('nav.main')}
      position={{ base: 'sticky', lg: pathname === SITE_URLS.ROOT ? 'fixed' : 'sticky' }}
      w="full"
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
      <HStack maxW="8xl" mx="auto" gap={{ base: 0, sm: 2 }}>
        <HStack
          gap={{ base: 'clamp(0px, calc(8vw - 26px), 4px)', sm: 2 }}
          position="relative"
          isolation="isolate"
        >
          <ElasticIndicator value={activeTab} />
          {navLinks.map(({ label, path }) => (
            <Flex
              asChild
              key={path}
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
                to={path === SITE_URLS.EDITOR.ROOT ? (editorRoute?.pathname ?? path) : path}
                end={path === SITE_URLS.ROOT}
                aria-busy={(path === SITE_URLS.EDITOR.ROOT && isEditorPending) || undefined}
              >
                <Box
                  as="span"
                  data-indicator-value={path}
                  position="relative"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  minW={{ base: '44px', lg: 'auto' }}
                  h={{ base: 10, lg: 'auto' }}
                  px={{ base: 'clamp(4px, calc(8vw - 22px), 12px)', sm: 4 }}
                  py={{ lg: 2 }}
                  minH={{ lg: 10 }}
                  borderRadius="xl"
                >
                  {label}
                  {path === SITE_URLS.EDITOR.ROOT && isEditorPending && <EditorTabSpinner />}
                </Box>
              </NavLink>
            </Flex>
          ))}
        </HStack>
        <Spacer />
        <Flex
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
                onClick={openSharing}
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
                    <Menu.Item value="analytics" minH="44px" onSelect={openSharing}>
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
      {analyticsEnabled && <SharingBanner onSettings={openSharing} onSave={saveSharing} />}
      {analyticsEnabled && (
        <ConfirmModal
          isOpen={!!choice}
          onClose={() => setChoice(undefined)}
          headerContent={t('analytics.settings')}
          bodyContent={
            <>
              <Checkbox.Root
                colorPalette="teal"
                minH={11}
                checked={choice === 'stats' || choice === 'replay'}
                onCheckedChange={({ checked }) => setChoice(checked ? 'stats' : 'off')}
              >
                <Checkbox.HiddenInput />
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Label fontWeight="semibold">{t('analytics.stats')}</Checkbox.Label>
              </Checkbox.Root>
              <Box fontSize="sm" color="fg.muted" mb={2}>
                {t('analytics.purpose')}
              </Box>
              <Box fontSize="sm" mb={2}>
                {t('analytics.statisticsQuota')}
              </Box>
              <Checkbox.Root
                colorPalette="teal"
                minH={11}
                disabled={choice === 'off'}
                checked={choice === 'replay'}
                onCheckedChange={({ checked }) => setChoice(checked ? 'replay' : 'stats')}
              >
                <Checkbox.HiddenInput />
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Label fontWeight="semibold">{t('analytics.replay')}</Checkbox.Label>
              </Checkbox.Root>
              <Box fontSize="sm" color="fg.muted" mb={3}>
                {t('analytics.masking')}
              </Box>
              <Box fontSize="sm">{t('analytics.privacy')}</Box>
            </>
          }
          confirmLabel={t('common.save')}
          onConfirm={() => {
            if (choice) saveSharing(choice);
          }}
        />
      )}
    </Box>
  );
}
