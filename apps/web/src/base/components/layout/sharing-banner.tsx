import { Box, Button, Flex, Icon, Portal, Text } from '@chakra-ui/react';
import { ShieldCheck } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { type Sharing, shouldShowSharingBanner, subscribeToSharing } from '@/lib/product-analytics';

interface SharingBannerProps {
  onSettings: () => void;
  onSave: (value: Sharing) => void;
}

export function SharingBanner({ onSettings, onSave }: SharingBannerProps) {
  const { t } = useTranslation();
  const visible = useSyncExternalStore(subscribeToSharing, shouldShowSharingBanner);
  if (!visible) return null;

  return (
    <Portal>
      <Box
        as="section"
        aria-label={t('analytics.bannerTitle')}
        position="fixed"
        insetX={3}
        bottom={{
          base: import.meta.env.DEV ? '4rem' : 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
          md: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
        }}
        zIndex="banner"
        mx="auto"
        maxW="lg"
        maxH="80dvh"
        overflowY="auto"
        bg="bg.overlayPanel"
        borderWidth="1px"
        borderRadius="xl"
        boxShadow="lg"
        px={4}
        pt={2}
        pb={4}
      >
        <Flex align="center" gap={2}>
          <Icon as={ShieldCheck} color="teal.fg" boxSize={5} aria-hidden />
          <Text fontWeight="semibold" flex={1}>
            {t('analytics.bannerTitle')}
          </Text>
          <Button variant="ghost" minH={11} size="sm" me={-2} onClick={onSettings}>
            {t('analytics.customize')}
          </Button>
        </Flex>
        <Text fontSize="sm" color="fg.muted" wordBreak="keep-all" mb={3}>
          {t('analytics.notice')}
        </Text>
        <Text fontSize="sm" wordBreak="keep-all" mb={3}>
          {t('analytics.statisticsQuota')}
        </Text>
        <Flex gap={2} css={{ '& button': { borderColor: 'border.emphasized' } }}>
          <Button flex={1} minH={11} variant="outline" onClick={() => onSave('off')}>
            {t('analytics.rejectAll')}
          </Button>
          <Button flex={1} minH={11} variant="outline" onClick={() => onSave('replay')}>
            {t('analytics.acceptAll')}
          </Button>
        </Flex>
      </Box>
    </Portal>
  );
}
