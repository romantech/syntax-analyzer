import { Button, CloseButton, Dialog, Portal } from '@chakra-ui/react';
import { X } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

interface ConfirmModalProps {
  onConfirm: () => void;
  headerContent: ReactNode;
  bodyContent: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  isOpen: boolean;
  onClose: () => void;
  finalFocusEl?: Dialog.RootProps['finalFocusEl'];
}

export default function ConfirmModal({
  onConfirm,
  isOpen,
  onClose,
  headerContent,
  bodyContent,
  confirmLabel,
  destructive = false,
  finalFocusEl,
}: ConfirmModalProps) {
  const { t } = useTranslation();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const descriptionId = useId();
  return (
    <Dialog.Root
      role="alertdialog"
      open={isOpen}
      onOpenChange={({ open }) => {
        if (!open) onClose();
      }}
      initialFocusEl={() => cancelRef.current}
      finalFocusEl={finalFocusEl}
      restoreFocus
      placement="center"
      scrollBehavior="inside"
      size="sm"
    >
      <Portal>
        <Dialog.Backdrop bg="blackAlpha.600" />
        <Dialog.Positioner px={4}>
          <Dialog.Content
            aria-describedby={descriptionId}
            textStyle="md"
            borderRadius="md"
            bg="bg.overlayPanel"
          >
            <Dialog.Header pt={4}>
              <Dialog.Title fontSize="lg" lineHeight="base" fontWeight="bold">
                {headerContent}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.CloseTrigger asChild>
              <CloseButton
                size="sm"
                insetEnd={3}
                aria-label={t('common.close')}
                _icon={{ boxSize: 5 }}
              >
                <X />
              </CloseButton>
            </Dialog.CloseTrigger>
            <Dialog.Body id={descriptionId} pb={2} wordBreak="keep-all">
              {bodyContent}
            </Dialog.Body>
            <Dialog.Footer pt={4}>
              <Button
                ref={cancelRef}
                variant="subtle"
                css={{ '--subtle-button-bg': 'colors.bg.overlayButton' }}
                onClick={onClose}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="outline"
                colorPalette={destructive ? 'red' : 'teal'}
                _light={
                  destructive
                    ? {
                        color: 'red.700',
                        borderColor: 'red.600',
                        _hover: {
                          bg: 'color-mix(in srgb, {colors.red.600} 8%, {colors.white})',
                        },
                      }
                    : { color: 'teal.fg' }
                }
                onClick={onConfirm}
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
