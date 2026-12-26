import { Box, Button, Flex, Icon, Text } from '@chakra-ui/react';
import { ShieldCheck } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { type Sharing, shouldShowSharingBanner, subscribeToSharing } from '@/lib/product-analytics';

interface SharingBannerProps {
  fitViewport?: boolean;
  settingsOpen: boolean;
  onSettings: (trigger: HTMLButtonElement) => void;
  onSave: (value: Sharing) => void;
}

export function SharingBanner({
  fitViewport,
  settingsOpen,
  onSettings,
  onSave,
}: SharingBannerProps) {
  const { t } = useTranslation();
  const visible = useSyncExternalStore(subscribeToSharing, shouldShowSharingBanner);
  if (!visible) return null;

  return (
    <Flex
      direction="column"
      as="section"
      aria-label={t('analytics.bannerTitle')}
      visibility={settingsOpen ? 'hidden' : 'visible'}
      flexShrink={0}
      w="calc(100% - 24px)"
      maxW="lg"
      mt="12px"
      mb="var(--banner-bottom)"
      maxH={fitViewport ? 'calc(44dvh - var(--banner-bottom))' : undefined}
      overflowY="auto"
      bg="bg.overlayPanel"
      borderWidth="1px"
      borderRadius="xl"
      boxShadow="lg"
      scrollPaddingBlock="6px"
      overflowWrap="anywhere"
      css={{
        '--banner-bottom': {
          base: import.meta.env.DEV ? '64px' : 'calc(12px + env(safe-area-inset-bottom, 0px))',
          md: 'calc(12px + env(safe-area-inset-bottom, 0px))',
        },
        '& button': { minH: '44px', h: 'auto', maxW: 'full', whiteSpace: 'normal', py: 2, px: 2 },
        '&:lang(ko)': { wordBreak: 'keep-all' },
      }}
    >
      <Box overflowY="auto" minH="7rem" px="16px" pt="8px">
        <Flex align="center" justify="space-between" wrap="wrap" columnGap={2}>
          <Flex align="center" gap={2}>
            <Icon as={ShieldCheck} color="teal.fg" boxSize={5} aria-hidden />
            <Text fontWeight="semibold">{t('analytics.bannerTitle')}</Text>
          </Flex>
          <Button
            variant="ghost"
            size="sm"
            me={-2}
            onClick={(event) => onSettings(event.currentTarget)}
          >
            {t('analytics.customize')}
          </Button>
        </Flex>
        <Text fontSize="sm" color="fg.muted" mb={3}>
          {t('analytics.notice')}
        </Text>
        <Text fontSize="sm">{t('analytics.statisticsQuota')}</Text>
      </Box>
      <Flex
        mt={3}
        px="16px"
        pb="16px"
        flexShrink={0}
        gap={2}
        wrap="wrap"
        justify="end"
        css={{
          '& button': {
            flex: { base: '1 0 7rem', md: '0 0 10rem' },
            borderColor: 'border.emphasized',
          },
        }}
      >
        <Button variant="outline" onClick={() => onSave('off')}>
          {t('analytics.rejectAll')}
        </Button>
        <Button variant="outline" onClick={() => onSave('replay')}>
          {t('analytics.acceptAll')}
        </Button>
      </Flex>
    </Flex>
  );
}
