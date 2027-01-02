import { Button, ButtonGroup, Popover, Portal, Tooltip } from '@chakra-ui/react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSuppressTooltipOnClose } from '@/base/hooks';

const TAP_MODE_QUERY = '@media (max-width: 61.99em), (pointer: coarse)';

interface ConfirmPopoverProps {
  onConfirm: () => void;
  headerText: string;
  confirmLabel: string;
  tooltipLabel: string;
  tooltipDelay: number;
  destructive?: boolean;
  children: ReactElement;
}

export default function ConfirmPopover({
  onConfirm,
  headerText,
  confirmLabel,
  tooltipLabel,
  tooltipDelay,
  destructive = false,
  children,
}: ConfirmPopoverProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { suppressed: suppressTooltip, onOpenChange: trackTooltipClose } =
    useSuppressTooltipOnClose();

  const handleOpenChange = (nextOpen: boolean) => {
    trackTooltipClose(open, nextOpen);
    setOpen(nextOpen);
  };

  return (
    <Popover.Root size="sm" open={open} onOpenChange={(event) => handleOpenChange(event.open)}>
      <Tooltip.Root disabled={open || suppressTooltip} openDelay={tooltipDelay} closeOnPointerDown>
        <Popover.Trigger asChild>
          <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        </Popover.Trigger>
        <Portal>
          <Tooltip.Positioner>
            <Tooltip.Content>{tooltipLabel}</Tooltip.Content>
          </Tooltip.Positioner>
        </Portal>
      </Tooltip.Root>
      <Portal>
        <Popover.Positioner>
          <Popover.Content w="fit-content" minW={220}>
            <Popover.Arrow>
              <Popover.ArrowTip />
            </Popover.Arrow>
            <Popover.Header as="div" border="0" pb={3}>
              <Popover.Title
                fontWeight="semibold"
                css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
              >
                {headerText}
              </Popover.Title>
            </Popover.Header>
            <Popover.Footer as="div" justifyContent="flex-end" border="0">
              <ButtonGroup
                size="sm"
                css={{
                  '& button': {
                    [TAP_MODE_QUERY]: { minH: '44px', px: 4, fontSize: 'sm' },
                  },
                }}
              >
                <Popover.CloseTrigger asChild aria-label={t('common.cancel')}>
                  <Button
                    variant="subtle"
                    css={{ '--subtle-button-bg': 'colors.bg.overlayButton' }}
                  >
                    {t('common.cancel')}
                  </Button>
                </Popover.CloseTrigger>
                <Button
                  variant="solid"
                  colorPalette={destructive ? 'red' : 'teal'}
                  {...(destructive
                    ? {
                        bg: 'red.600',
                        color: 'white',
                        _hover: { bg: 'red.700' },
                      }
                    : {
                        _light: {
                          bg: 'teal.action',
                          color: 'white',
                          _hover: {
                            bg: 'color-mix(in srgb, {colors.teal.action} 80%, {colors.teal.700})',
                          },
                        },
                        _dark: {
                          bg: 'teal.accent',
                          color: 'teal.950',
                          _hover: { bg: 'teal.400' },
                        },
                      })}
                  onClick={() => {
                    onConfirm();
                    handleOpenChange(false);
                  }}
                >
                  {confirmLabel}
                </Button>
              </ButtonGroup>
            </Popover.Footer>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover.Root>
  );
}
