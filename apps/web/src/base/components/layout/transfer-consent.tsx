import { Checkbox, Link, Stack, Text } from '@chakra-ui/react';
import { useId } from 'react';
import { Trans, useTranslation } from 'react-i18next';

interface TransferConsentProps {
  required: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function TransferConsent({ required, checked, onChange }: TransferConsentProps) {
  const { t } = useTranslation();
  const descriptionId = useId();

  return (
    <Stack gap={1} fontSize="sm" borderTopWidth="1px" pt={3}>
      <Text id={descriptionId} color="fg.muted">
        <Trans
          t={t}
          i18nKey="analytics.transferNotice"
          components={{
            email: (
              <Link
                href="mailto:privacy@posthog.com"
                variant="underline"
                colorPalette="teal"
                display="inline"
                textDecorationColor="currentColor"
              />
            ),
          }}
        />
      </Text>
      {required && (
        <Checkbox.Root
          colorPalette="teal"
          minH="44px"
          checked={checked}
          onCheckedChange={({ checked }) => onChange(checked === true)}
        >
          <Checkbox.HiddenInput aria-describedby={descriptionId} />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label fontWeight="semibold">{t('analytics.transferConsent')}</Checkbox.Label>
        </Checkbox.Root>
      )}
    </Stack>
  );
}
