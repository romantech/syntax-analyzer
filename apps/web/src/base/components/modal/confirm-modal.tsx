import { Button, CloseButton, Dialog, Portal } from '@chakra-ui/react';
import { X } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

interface ConfirmModalProps {
  onConfirm: () => void;
  headerContent: ReactNode;
  bodyContent: ReactNode;
  confirmLabel: string;
  confirmDisabled?: boolean;
  cancelLabel?: string;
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
            overflowY="auto"
            overflowWrap="anywhere"
            css={{ '--dialog-padding': 'min(1.5rem, 6vw)' }}
            textStyle="md"
            borderRadius="md"
            bg="bg.overlayPanel"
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
                insetEnd={3}
                aria-label={t('common.close')}
                _icon={{ boxSize: 5 }}
              >
                <X />
              </CloseButton>
            </Dialog.CloseTrigger>
            <Dialog.Body
              id={descriptionId}
              px="var(--dialog-padding)"
              minH={role === 'dialog' ? '4rem' : undefined}
              pb={2}
              wordBreak="keep-all"
            >
              {bodyContent}
            </Dialog.Body>
            <Dialog.Footer
              px="var(--dialog-padding)"
              pt={4}
              flexWrap="wrap"
              css={{
                '& > button': {
                  flex: { base: '1 0 auto', sm: '0 0 auto' },
                  maxW: 'full',
                  whiteSpace: 'normal',
                  h: 'auto',
                  minH: 10,
                  py: 2,
                },
              }}
            >
              <Button
                ref={cancelRef}
                variant="subtle"
                css={{ '--subtle-button-bg': 'colors.bg.overlayButton' }}
                onClick={onClose}
              >
                {cancelLabel ?? t('common.cancel')}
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
