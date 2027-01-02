import { CloseButton, createToaster, Icon, Portal, Toast, Toaster } from '@chakra-ui/react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const TAP_MODE_QUERY = '@media (max-width: 61.99em), (pointer: coarse)';

type ToastOptions = {
  title: string;
  status: 'success' | 'error';
  duration?: number;
};

const toaster = createToaster({
  placement: 'top-end',
  offsets: {
    top: 'calc(4.75rem + env(safe-area-inset-top, 0px))',
    left: '0.5rem',
    right: '0.5rem',
    bottom: '1rem',
  },
});

export function showToast({ title, status, duration }: ToastOptions): void {
  toaster.create({
    title,
    type: status,
    duration: duration ?? (status === 'error' ? 6000 : 3000),
    closable: true,
  });
}

export function AppToaster() {
  const { t } = useTranslation();
  return (
    <Portal>
      <Toaster
        toaster={toaster}
        label={t('common.notifications')}
        aria-label={t('common.notifications')}
      >
        {(toast) => (
          <Toast.Root
            w="fit-content"
            minW="min(300px, calc(100vw - 1rem))"
            maxW="min(560px, calc(100vw - 1rem))"
            alignItems="center"
            gap={3}
            py={3}
            ps={4}
            pe={3}
            borderRadius="md"
            borderWidth="1px"
            boxShadow="sm"
            css={{
              '&[data-type=success]': {
                bg: 'bg.overlayPanel',
                color: 'fg',
                borderColor: 'teal.border',
                _dark: {
                  borderColor: 'color-mix(in srgb, {colors.teal.accent} 45%, {colors.border})',
                },
              },
              '&[data-type=error]': {
                bg: 'bg.overlayPanel',
                color: 'fg',
                borderColor: 'red.600',
                _dark: {
                  borderColor: 'color-mix(in srgb, {colors.red.400} 55%, {colors.border})',
                },
              },
            }}
          >
            <Icon
              as={toast.type === 'success' ? CircleCheck : CircleAlert}
              boxSize={5}
              flexShrink={0}
              color={toast.type === 'success' ? 'teal.fg' : 'fg.error'}
              aria-hidden
            />
            <Toast.Title
              fontSize="sm"
              lineHeight="base"
              fontWeight="semibold"
              flex={1}
              minW={0}
              me={0}
              css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
            >
              {toast.title}
            </Toast.Title>
            <Toast.CloseTrigger asChild>
              <CloseButton
                position="static"
                ms="auto"
                flexShrink={0}
                aria-label={t('common.close')}
                size="sm"
                color="fg.muted"
                _hover={{ bg: 'blackAlpha.100', color: 'fg', _dark: { bg: 'whiteAlpha.100' } }}
                _active={{ bg: 'blackAlpha.200', _dark: { bg: 'whiteAlpha.200' } }}
                _icon={{ boxSize: 4 }}
                css={{
                  [TAP_MODE_QUERY]: {
                    boxSize: '44px',
                    minW: '44px',
                    minH: '44px',
                    my: '-8px',
                    me: '-8px',
                  },
                }}
              >
                <X aria-hidden />
              </CloseButton>
            </Toast.CloseTrigger>
          </Toast.Root>
        )}
      </Toaster>
    </Portal>
  );
}
