import { Box, Button, CloseButton, Dialog, Portal } from '@chakra-ui/react';
import { X } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const TAP_MODE_QUERY = '@media (max-width: 61.99em), (pointer: coarse)';

interface ConfirmModalProps {
  onConfirm: () => void;
  headerContent: ReactNode;
  bodyContent: ReactNode;
  confirmLabel: string;
  confirmDisabled?: boolean;
  cancelLabel?: string;
  footerNotice?: ReactNode;
  destructive?: boolean;
  isOpen: boolean;
  onClose: () => void;
  role?: Dialog.RootProps['role'];
  initialFocusEl?: Dialog.RootProps['initialFocusEl'];
  finalFocusEl?: Dialog.RootProps['finalFocusEl'];
}

export default function ConfirmModal({
  onConfirm,
  isOpen,
  onClose,
  headerContent,
  bodyContent,
  confirmLabel,
  confirmDisabled,
  cancelLabel,
  footerNotice,
  destructive = false,
  role = 'alertdialog',
  initialFocusEl,
  finalFocusEl,
}: ConfirmModalProps) {
  const { t } = useTranslation();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const descriptionId = useId();
  return (
    <Dialog.Root
      role={role}
      open={isOpen}
      onOpenChange={({ open }) => {
        if (!open) onClose();
      }}
      initialFocusEl={initialFocusEl ?? (() => cancelRef.current)}
      finalFocusEl={finalFocusEl}
      restoreFocus
      placement="center"
      scrollBehavior="inside"
      size="sm"
    >
      <Portal>
        <Dialog.Backdrop bg="blackAlpha.600" />
        <Dialog.Positioner px="16px">
          <Dialog.Content
            aria-describedby={role === 'alertdialog' ? descriptionId : undefined}
            maxH="calc(100% - 32px)"
            overflowWrap="anywhere"
            css={{ '--dialog-padding': 'min(1.5rem, 6vw)' }}
            textStyle="md"
          >
            <Dialog.Header pt={4} ps="var(--dialog-padding)" pe={14}>
              <Dialog.Title
                minW={0}
                overflowWrap="anywhere"
                fontSize="lg"
                lineHeight="base"
                fontWeight="bold"
                textWrap="balance"
                css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
              >
                {headerContent}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.CloseTrigger asChild>
              <CloseButton
                size="sm"
                top={3}
                insetEnd={3}
                aria-label={t('common.close')}
                _icon={{ boxSize: 5 }}
                css={{
                  [TAP_MODE_QUERY]: {
                    boxSize: '44px',
                    minW: '44px',
                    minH: '44px',
                    top: '6px',
                    insetEnd: '6px',
                  },
                }}
              >
                <X aria-hidden />
              </CloseButton>
            </Dialog.CloseTrigger>
            <Dialog.Body
              id={descriptionId}
              px="var(--dialog-padding)"
              minH={role === 'dialog' ? '4rem' : undefined}
              pb={role === 'dialog' ? 4 : 2}
              css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
            >
              {bodyContent}
            </Dialog.Body>
            <Dialog.Footer
              px="var(--dialog-padding)"
              pt={role === 'dialog' ? 3 : 4}
              pb={4}
              borderTopWidth={role === 'dialog' ? '1px' : undefined}
              borderColor="border"
              flexWrap="wrap"
              css={{
                '& > button': {
                  flex: { base: '1 0 auto', sm: '0 0 auto' },
                  maxW: 'full',
                  whiteSpace: 'normal',
                  h: 'auto',
                  minH: { base: '44px', lg: 10 },
                  py: 2,
                  [TAP_MODE_QUERY]: { minH: '44px' },
                },
              }}
            >
              {footerNotice && (
                <Box w="full" flexBasis="100%" css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}>
                  {footerNotice}
                </Box>
              )}
              <Button
                ref={cancelRef}
                variant="subtle"
                css={{ '--subtle-button-bg': 'colors.bg.overlayButton' }}
                onClick={onClose}
              >
                {cancelLabel ?? t('common.cancel')}
              </Button>
              <Button
                variant="solid"
                colorPalette={destructive ? 'red' : 'teal'}
                {...(destructive
                  ? {
                      bg: 'red.600',
                      color: 'white',
                      _hover: { bg: 'red.700', _disabled: { bg: 'red.600' } },
                    }
                  : {
                      _light: {
                        bg: 'teal.action',
                        color: 'white',
                        _hover: {
                          bg: 'color-mix(in srgb, {colors.teal.action} 80%, {colors.teal.700})',
                          _disabled: { bg: 'teal.action' },
                        },
                      },
                      _dark: {
                        bg: 'teal.accent',
                        color: 'teal.950',
                        _hover: { bg: 'teal.400', _disabled: { bg: 'teal.accent' } },
                      },
                    })}
                onClick={onConfirm}
                disabled={confirmDisabled}
              >
                {confirmLabel}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
