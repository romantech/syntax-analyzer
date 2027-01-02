import { Box, Button, Flex, Icon, Text } from '@chakra-ui/react';
import { ShieldCheck } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { shouldShowSharingBanner, subscribeToSharing } from '@/lib/product-analytics';

interface SharingBannerProps {
  fitViewport?: boolean;
  settingsOpen: boolean;
  onSettings: (trigger: HTMLButtonElement) => void;
  onDecline: () => void;
}

export function SharingBanner({
  fitViewport,
  settingsOpen,
  onSettings,
  onDecline,
}: SharingBannerProps) {
  const { t } = useTranslation();
  const visible = useSyncExternalStore(subscribeToSharing, shouldShowSharingBanner);
  if (!visible) return null;

  return (
    <Box
      as="section"
      aria-label={t('analytics.bannerTitle')}
      visibility={settingsOpen ? 'hidden' : 'visible'}
      pointerEvents={settingsOpen ? 'none' : 'auto'}
      h={settingsOpen ? 0 : undefined}
      flexShrink={0}
      w="full"
      maxH={settingsOpen ? 0 : fitViewport ? '34dvh' : undefined}
      overflow="hidden"
      bg="bg.overlayPanel"
      borderBottomWidth={settingsOpen ? 0 : '1px'}
      borderColor="border"
      overflowWrap="anywhere"
      css={{
        '& button': { minH: '44px', h: 'auto', maxW: 'full', whiteSpace: 'normal', py: 2, px: 3 },
        '&:lang(ko)': { wordBreak: 'keep-all' },
      }}
    >
      <Flex
        direction={{ base: 'column', md: 'row' }}
        align={{ md: 'center' }}
        justify="space-between"
        gap={{ base: 2.5, md: 4 }}
        maxW="8xl"
        w="full"
        h={fitViewport ? 'full' : undefined}
        maxH={fitViewport ? '34dvh' : undefined}
        mx="auto"
        px={{ base: 3, lg: 4 }}
        py={{ base: 2.5, md: 3 }}
      >
        <Box overflowY="auto" flex="1 1 auto" minH={0} scrollPaddingBlock="6px">
          <Flex align="center" gap={2} mb={1}>
            <Icon as={ShieldCheck} color="teal.fg" boxSize={4} flexShrink={0} aria-hidden />
            <Text fontSize="sm" fontWeight="semibold">
              {t('analytics.bannerTitle')}
            </Text>
          </Flex>
          <Text fontSize="sm" color="fg.muted" mb={1}>
            {t('analytics.notice')}
          </Text>
          <Text fontSize="sm">{t('analytics.statisticsQuota')}</Text>
        </Box>
        <Flex
          flexShrink={0}
          gap={2}
          wrap="wrap"
          justify="end"
          css={{
            '& button': {
              flex: { base: '1 0 7rem', md: '0 0 auto' },
              minW: { md: '7.5rem' },
              borderWidth: '1px',
              borderColor: 'gray.500',
              _light: { borderColor: 'gray.400' },
              '--subtle-button-bg': 'colors.bg.overlayButton',
            },
          }}
        >
          <Button variant="subtle" onClick={onDecline}>
            {t('analytics.rejectAll')}
          </Button>
          <Button variant="subtle" onClick={(event) => onSettings(event.currentTarget)}>
            {t('analytics.customize')}
          </Button>
        </Flex>
      </Flex>
    </Box>
  );
}
