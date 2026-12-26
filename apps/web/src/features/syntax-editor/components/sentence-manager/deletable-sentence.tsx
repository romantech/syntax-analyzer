import {
  Badge,
  HStack,
  IconButton,
  type IconButtonProps,
  Stack,
  Text,
  useDisclosure,
} from '@chakra-ui/react';
import { SquarePen, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ConfirmModal, Tooltip, tokenJoiner } from '@/base';
import DateChip from '@/base/components/ui/date-chip';
import { isLessThanAgo } from '@/base/utils/date';
import {
  CONTROL_OPEN_POPUP_DELAY,
  NEW_BADGE_DISPLAY_DURATION,
} from '@/features/syntax-editor/constants/settings';

const actionButtonProps = {
  variant: 'ghost',
  colorPalette: 'gray',
  boxSize: 11,
  minW: 0,
  flexShrink: 0,
  focusRingOffset: '-2px',
  _hover: { bg: 'bg.muted' },
  _icon: { boxSize: 4 },
  css: { '@media (hover: hover) and (pointer: fine)': { w: 10 } },
} satisfies IconButtonProps;

interface DeletableSentenceProps {
  editorPath: string;
  onDelete: () => void;
  hideDeleteButton?: boolean;
  maskSentence?: boolean;
  sentence: string[] | string;
  badges: ReactNode;
  createdAt?: string;
}

export default function DeletableSentence({
  editorPath,
  sentence,
  createdAt,
  onDelete,
  badges,
  hideDeleteButton = false,
  maskSentence = false,
}: DeletableSentenceProps) {
  const { t } = useTranslation();
  const { open, onOpen, onClose } = useDisclosure();
  const sentenceText = typeof sentence === 'string' ? sentence : tokenJoiner(sentence);

  return (
    <HStack align="center" gap={0} py={createdAt ? 2.5 : 1.5}>
      <Stack flex={1} align="start" gap={1} minW={0}>
        <Text lang="en" overflowWrap="anywhere" data-ph-mask={maskSentence ? '' : undefined}>
          {sentenceText}
        </Text>
        {(createdAt || badges) && (
          <HStack as="span" gap={1.5} flexWrap="wrap">
            {createdAt && <DateChip date={createdAt} h={5} />}
            {createdAt && isLessThanAgo(createdAt, NEW_BADGE_DISPLAY_DURATION) && (
              <Badge colorPalette="teal">{t('editor.newBadge')}</Badge>
            )}
            {badges}
          </HStack>
        )}
      </Stack>
      <Tooltip label={t('common.edit')} openDelay={CONTROL_OPEN_POPUP_DELAY}>
        <IconButton {...actionButtonProps} asChild>
          <Link
            to={editorPath}
            aria-label={t('editor.editSentenceLabel', { sentence: sentenceText })}
          >
            <SquarePen aria-hidden />
          </Link>
        </IconButton>
      </Tooltip>
      {!hideDeleteButton && (
        <IconButton
          {...actionButtonProps}
          type="button"
          aria-label={t('editor.deleteSentenceLabel', { sentence: sentenceText })}
          onClick={onOpen}
        >
          <Trash2 aria-hidden />
        </IconButton>
      )}
      <ConfirmModal
        isOpen={open}
        onClose={onClose}
        onConfirm={() => {
          onClose();
          onDelete();
        }}
        headerContent={t('editor.deleteSentenceTitle')}
        bodyContent={t('editor.deleteSentenceConfirm')}
        confirmLabel={t('common.delete')}
        destructive
      />
    </HStack>
  );
}
