import { Badge, HStack, IconButton, Stack, Text, useDisclosure } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { LuSquarePen } from 'react-icons/lu';
import { Link } from 'react-router';

import {
  ConfirmModal,
  DateChip,
  DeleteButtonIcon,
  isLessThanAgo,
  Tooltip,
  tokenJoiner,
} from '@/base';
import { CONTROL_OPEN_POPUP_DELAY, NEW_BADGE_DISPLAY_DURATION } from '@/features/syntax-editor';

interface DeletableSentenceProps {
  editorPath: string;
  onDelete: () => void;
  hideDeleteButton?: boolean;
  sentence: string[] | string;
  showGPTBadge: boolean;
  createdAt: string;
}

export default function DeletableSentence({
  editorPath,
  sentence,
  createdAt,
  onDelete,
  showGPTBadge,
  hideDeleteButton = false,
}: DeletableSentenceProps) {
  const { t } = useTranslation();
  const { open, onOpen, onClose } = useDisclosure();
  const sentenceText = typeof sentence === 'string' ? sentence : tokenJoiner(sentence);

  return (
    <HStack align="center" gap={0} py={2}>
      <Stack flex={1} align="start" gap={0.5} minW={0}>
        <Text lang="en" overflowWrap="anywhere">
          {sentenceText}
        </Text>
        <HStack as="span" gap={1.5} flexWrap="wrap">
          <DateChip date={createdAt} h={5} />
          {isLessThanAgo(createdAt, NEW_BADGE_DISPLAY_DURATION) && (
            <Badge colorPalette="teal">{t('editor.newBadge')}</Badge>
          )}
          {showGPTBadge && <Badge colorPalette="orange">AI</Badge>}
        </HStack>
      </Stack>
      <Tooltip label={t('common.edit')} openDelay={CONTROL_OPEN_POPUP_DELAY}>
        <IconButton
          asChild
          variant="ghost"
          colorPalette="teal"
          boxSize={11}
          flexShrink={0}
          focusRingOffset="-2px"
          _icon={{ boxSize: 4 }}
        >
          <Link
            to={editorPath}
            aria-label={t('editor.editSentenceLabel', { sentence: sentenceText })}
          >
            <LuSquarePen aria-hidden />
          </Link>
        </IconButton>
      </Tooltip>
      {!hideDeleteButton && (
        <DeleteButtonIcon
          aria-label={t('editor.deleteSentenceLabel', { sentence: sentenceText })}
          onClick={onOpen}
          flexShrink={0}
          focusRingOffset="-2px"
        />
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
