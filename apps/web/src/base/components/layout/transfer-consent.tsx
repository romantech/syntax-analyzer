import { Checkbox, Link, Stack, Text } from '@chakra-ui/react';
import { type Ref, useId } from 'react';
import { Trans, useTranslation } from 'react-i18next';

interface TransferConsentProps {
  required: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
  containerRef?: Ref<HTMLDivElement>;
  subject?: 'selected' | 'stats';
  showHint?: boolean;
}

export function TransferConsent({
  required,
  checked,
  onChange,
  containerRef,
  subject = 'selected',
  showHint = true,
}: TransferConsentProps) {
  const { t } = useTranslation();
  const descriptionId = useId();
  const noticeKey =
    subject === 'stats' ? 'analytics.statsTransferNotice' : 'analytics.transferNotice';
  const consentKey =
    subject === 'stats' ? 'analytics.statsTransferConsent' : 'analytics.transferConsent';

  return (
    <Stack
      ref={containerRef}
      gap={1.5}
      fontSize="sm"
      borderTopWidth="1px"
      borderColor="border"
      pt={3}
    >
      <Text id={descriptionId} color="fg.muted">
        <Trans
          t={t}
          i18nKey={noticeKey}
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
        <>
          {showHint && !checked && (
            <Text role="status" color="teal.fg" fontWeight="medium">
              {t('analytics.transferHint')}
            </Text>
          )}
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
            <Checkbox.Label fontWeight="semibold">{t(consentKey)}</Checkbox.Label>
          </Checkbox.Root>
        </>
      )}
    </Stack>
  );
}
