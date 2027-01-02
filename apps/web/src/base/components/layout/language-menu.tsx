import { IconButton, Menu, Portal, Tooltip } from '@chakra-ui/react';
import { Check, Languages } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { useSuppressTooltipOnClose } from '@/base/hooks';
import { changeLanguage, getActiveLanguage } from '@/i18n';
import { isLanguage, LANGUAGES, localizePath } from '@/i18n/languages';

export function LanguageMenu() {
  const { t, i18n } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { suppressed: suppressTooltip, onOpenChange: trackTooltipClose } =
    useSuppressTooltipOnClose();
  const language = getActiveLanguage(i18n);
  const label = t('nav.language', { language: LANGUAGES[language] });

  const handleOpenChange = (nextOpen: boolean) => {
    trackTooltipClose(open, nextOpen);
    setOpen(nextOpen);
  };

  const handleLanguageChange = (value: string) => {
    if (!isLanguage(value)) return;
    const targetPath = localizePath(pathname, value);
    if (targetPath !== pathname) {
      void navigate(`${targetPath}${search}${hash}`, { state: { persistLanguage: true } });
      return;
    }
    changeLanguage(value);
  };

  return (
    <Menu.Root
      open={open}
      onOpenChange={(event) => handleOpenChange(event.open)}
      positioning={{ placement: 'bottom-end' }}
      lazyMount
    >
      <Tooltip.Root disabled={open || suppressTooltip} openDelay={300} closeOnPointerDown lazyMount>
        <Menu.Trigger asChild>
          <Tooltip.Trigger asChild>
            <IconButton
              aria-label={label}
              variant="ghost"
              boxSize={{ base: '44px', lg: 10 }}
              minW={{ base: '44px', lg: 10 }}
            >
              <Languages aria-hidden />
            </IconButton>
          </Tooltip.Trigger>
        </Menu.Trigger>
        <Portal>
          <Tooltip.Positioner>
            <Tooltip.Content>{label}</Tooltip.Content>
          </Tooltip.Positioner>
        </Portal>
      </Tooltip.Root>
      <Portal>
        <Menu.Positioner>
          <Menu.Content
            minW={36}
            _focusVisible={{
              '& [data-part="item"][data-highlighted]': {
                outline: '2px solid',
                outlineColor: 'colorPalette.focusRing',
                outlineOffset: '-2px',
              },
            }}
          >
            <Menu.RadioItemGroup
              value={language}
              onValueChange={({ value }) => handleLanguageChange(value)}
            >
              {Object.entries(LANGUAGES).map(([value, name]) => (
                <Menu.RadioItem
                  key={value}
                  value={value}
                  valueText={name}
                  lang={value}
                  minH="44px"
                  _checked={{ fontWeight: 'semibold' }}
                >
                  <Menu.ItemIndicator>
                    <Check size={16} aria-hidden />
                  </Menu.ItemIndicator>
                  <Menu.ItemText flex={1}>{name}</Menu.ItemText>
                </Menu.RadioItem>
              ))}
            </Menu.RadioItemGroup>
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}
