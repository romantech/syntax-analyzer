import { IconButton, Menu, Portal } from '@chakra-ui/react';
import { Check, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { changeLanguage, getActiveLanguage } from '@/i18n';
import { isLanguage, LANGUAGES, localizePath } from '@/i18n/languages';

export function LanguageMenu() {
  const { t, i18n } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const language = getActiveLanguage(i18n);
  const label = t('nav.language', { language: LANGUAGES[language] });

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
    <Menu.Root positioning={{ placement: 'bottom-end' }} lazyMount>
      <Menu.Trigger asChild>
        <IconButton
          aria-label={label}
          title={label}
          variant="ghost"
          boxSize={{ base: '44px', lg: 10 }}
          minW={{ base: '44px', lg: 10 }}
        >
          <Languages />
        </IconButton>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content
            aria-label={t('nav.languages')}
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
                <Menu.RadioItem key={value} value={value} valueText={name} lang={value} minH="44px">
                  <Menu.ItemText flex={1}>{name}</Menu.ItemText>
                  <Menu.ItemIndicator>
                    <Check size={16} />
                  </Menu.ItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioItemGroup>
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}
