import { Card, type CardRootProps, CloseButton, HStack, Icon, Text } from '@chakra-ui/react';
import { Info, X } from 'lucide-react';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';

const TAP_MODE_QUERY = '@media (max-width: 61.99em), (pointer: coarse)';

interface NoticeProps extends CardRootProps {
  ref?: Ref<HTMLDivElement>;
  text: string;
  onClose?: () => void;
  closeLabel?: string;
}

export default function Notice({ text, onClose, closeLabel, ...cardProps }: NoticeProps) {
  const { t } = useTranslation();

  return (
    <Card.Root variant="subtle" w="full" bg="bg.emphasized" {...cardProps}>
      <Card.Body px={4} py={3}>
        <HStack align="start" gap={2.5}>
          <Icon as={Info} boxSize={4} mt={1} flexShrink={0} aria-hidden />
          <Text
            flex={1}
            minW={0}
            fontSize="sm"
            lineHeight="tall"
            overflowWrap="break-word"
            css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
          >
            {text}
          </Text>
          {onClose && (
            <CloseButton
              size="sm"
              flexShrink={0}
              my={-1}
              me={-1.5}
              color="fg"
              _hover={{ bg: 'blackAlpha.100', _dark: { bg: 'whiteAlpha.100' } }}
              _active={{ bg: 'blackAlpha.200', _dark: { bg: 'whiteAlpha.200' } }}
              _icon={{ boxSize: 4 }}
              css={{
                [TAP_MODE_QUERY]: {
                  boxSize: '44px',
                  minW: '44px',
                  minH: '44px',
                  my: '-10px',
                  me: '-12px',
                  ms: '-6px',
                },
              }}
              aria-label={closeLabel ?? t('common.close')}
              onClick={onClose}
            >
              <X aria-hidden />
            </CloseButton>
          )}
        </HStack>
      </Card.Body>
    </Card.Root>
  );
}
