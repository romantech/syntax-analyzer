import { Button } from '@chakra-ui/react';
import { useAtom, useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '@/base';
import {
  type ConstituentWithoutId,
  selectedTagActionAtom,
  tagInfoModeAtom,
} from '@/features/syntax-editor';
import { getConstituentTranslation } from '@/features/syntax-editor/helpers/constituent-translation';

interface TagButtonProps {
  constituent: ConstituentWithoutId;
  onKeyboardSelect?: () => void;
  onSelect?: (tag: ConstituentWithoutId) => void;
  disabled?: boolean;
}

export default function SelectableTagButton({
  constituent,
  onSelect,
  onKeyboardSelect,
  disabled,
}: TagButtonProps) {
  const { t } = useTranslation();
  const isTagInfoMode = useAtomValue(tagInfoModeAtom);
  const [selectedTag, setSelectedTag] = useAtom(selectedTagActionAtom);

  const { name, description } = getConstituentTranslation(t, constituent);
  const isSelected = selectedTag?.elementId === constituent.elementId;
  return (
    <Tooltip
      label={description}
      disabled={!isTagInfoMode}
      interactive
      positioning={{ placement: 'top' }}
      contentProps={{ maxW: 'min(20rem, calc(100vw - 16px))', whiteSpace: 'normal' }}
    >
      <Button
        size="sm"
        minH={onSelect ? '44px' : { base: '44px', lg: 8 }}
        aria-pressed={isSelected}
        disabled={disabled}
        h="auto"
        maxW="full"
        whiteSpace="normal"
        overflowWrap="anywhere"
        py={1.5}
        onClick={(event) => {
          if (onSelect) {
            onSelect(constituent);
            return;
          }
          setSelectedTag(isSelected ? null : constituent);
          if (!isSelected && event.detail === 0) onKeyboardSelect?.();
        }}
        variant={isSelected ? 'outline' : 'subtle'}
        colorPalette={isSelected ? 'teal' : 'gray'}
        css={
          onSelect && !isSelected
            ? { '--subtle-button-bg': 'colors.bg.tagPickerButton' }
            : undefined
        }
      >
        {name}
      </Button>
    </Tooltip>
  );
}
