import {
  Alert,
  Badge,
  Box,
  Button,
  CloseButton,
  Drawer,
  HStack,
  Icon,
  Portal,
  Stack,
  Text,
  useDisclosure,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { ChevronDown, ChevronUp, Eraser, Tag, X } from 'lucide-react';
import { type RefObject, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '@/base';
import {
  applySelectedTagAtom,
  CONTROL_OPEN_POPUP_DELAY,
  type ConstituentWithoutId,
  currentSegmentFromHistoryAtom,
  deleteModeAtom,
  getTagLabelsAtRange,
  isSegmentTouchedAtom,
  selectedAnalysisAtom,
  selectedTagActionAtom,
  selectedTokenRangeAtom,
  TagListAccordion,
  taggingFeedbackAtom,
} from '@/features/syntax-editor';
import { getConstituentTranslation } from '@/features/syntax-editor/helpers/constituent-translation';

import { EditorActions } from './control-panel';

const TAG_BADGE_PALETTE: Record<ConstituentWithoutId['type'], string> = {
  token: 'red',
  'token-group': 'blue',
  phrase: 'purple',
  clause: 'teal',
};

function CollapsedToolbarSummary({
  selectedTag,
  tagName,
  rangeLabel,
  isDeleteMode,
  isTouched,
}: {
  selectedTag: ConstituentWithoutId | null;
  tagName: string | null;
  rangeLabel: string | null;
  isDeleteMode: boolean;
  isTouched: boolean;
}) {
  const { t } = useTranslation();

  return (
    <HStack as="span" flex={1} minW={0} gap={2} align="center">
      {isDeleteMode ? (
        <HStack as="span" gap={1.5} minW={0} color="teal.fg">
          <Icon as={Eraser} boxSize={4} flexShrink={0} aria-hidden />
          <Text as="span" fontSize="sm" fontWeight="semibold" truncate>
            {t('editor.deleteMode')}
          </Text>
        </HStack>
      ) : selectedTag && tagName ? (
        <HStack as="span" gap={1.5} minW={0}>
          <Badge
            lang="en"
            colorPalette={TAG_BADGE_PALETTE[selectedTag.type]}
            variant="subtle"
            size="sm"
            px={1.5}
            borderRadius="sm"
            textTransform="none"
            flexShrink={0}
          >
            {selectedTag.abbreviation}
          </Badge>
          <Text as="span" fontSize="sm" fontWeight="medium" color="fg" truncate>
            {tagName}
          </Text>
          {rangeLabel && (
            <Text as="span" fontSize="xs" fontWeight="normal" color="fg.muted" minW={0} truncate>
              {rangeLabel}
            </Text>
          )}
        </HStack>
      ) : (
        <HStack as="span" gap={1.5} minW={0}>
          <Icon as={Tag} boxSize={4} flexShrink={0} aria-hidden />
          <Text as="span" fontSize="sm" fontWeight="medium" color="fg" truncate>
            {t('editor.taggingTools')}
          </Text>
        </HStack>
      )}
      {isTouched && (
        <Badge
          colorPalette="orange"
          variant="subtle"
          size="sm"
          px={1.5}
          borderRadius="sm"
          textTransform="none"
          flexShrink={0}
        >
          {t('editor.unsaved')}
        </Badge>
      )}
    </HStack>
  );
}

export default function TapSelectionControls({
  sentenceRegionRef,
}: {
  sentenceRegionRef: RefObject<HTMLDivElement | null>;
}) {
  const { t } = useTranslation();
  const [selectedTag, setSelectedTag] = useAtom(selectedTagActionAtom);
  const selectedAnalysis = useAtomValue(selectedAnalysisAtom);
  const sentence = selectedAnalysis?.sentence;
  const segment = useAtomValue(currentSegmentFromHistoryAtom);
  const isDeleteMode = useAtomValue(deleteModeAtom);
  const isTouched = useAtomValue(isSegmentTouchedAtom);
  const [range, setRange] = useAtom(selectedTokenRangeAtom);
  const feedback = useAtomValue(taggingFeedbackAtom);
  const applyTag = useSetAtom(applySelectedTagAtom);
  const { open, setOpen, onClose } = useDisclosure();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const controlsId = useId();
  const actionsId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnToSentence = useRef(false);

  const begin = range ? Math.min(...range) : 0;
  const end = range ? Math.max(...range) + 1 : 0;
  const appliedTags = range && segment ? getTagLabelsAtRange(segment, begin, end) : [];
  const tagName = selectedTag && getConstituentTranslation(t, selectedTag).name;
  const rangeLabel =
    selectedTag && range
      ? t('editor.selectedRange', {
          range: begin + 1 === end ? String(end) : `${begin + 1}–${end}`,
        })
      : null;
  const isDuplicate = !!selectedTag && appliedTags.includes(selectedTag.label);
  const canFinish = !!selectedTag && !range;
  const hasStatusMessage = isDeleteMode || !!selectedTag;
  const focusSentence = () => sentenceRegionRef.current?.focus({ preventScroll: true });
  const cancelRange = () => {
    setRange(null);
    focusSentence();
  };
  const toggleCollapsed = () => {
    const nextCollapsed = !isCollapsed;
    if (nextCollapsed && open) onClose();
    setIsCollapsed(nextCollapsed);
  };

  return (
    <Drawer.Root
      open={open}
      onOpenChange={({ open }) => {
        if (open) returnToSentence.current = false;
        setOpen(open);
      }}
      placement="bottom"
      restoreFocus
      finalFocusEl={() =>
        returnToSentence.current ? sentenceRegionRef.current : triggerRef.current
      }
    >
      <Stack
        as="section"
        aria-label={t('editor.toolbar')}
        position="sticky"
        bottom={0}
        zIndex="sticky"
        flexShrink={0}
        maxH="50dvh"
        overflowY="auto"
        overscrollBehavior="contain"
        mx={-4}
        px={isCollapsed ? 0 : 4}
        pt={isCollapsed ? 0 : 3}
        pb={
          isCollapsed
            ? 'env(safe-area-inset-bottom, 0px)'
            : 'calc(var(--chakra-spacing-3) + env(safe-area-inset-bottom, 0px))'
        }
        gap={isCollapsed ? 0 : 2}
        bg={{ base: 'gray.50', _dark: 'bg.panel' }}
        borderTopWidth="1px"
        borderColor="border"
        boxShadow={{ base: '0 -1px 8px rgb(0 0 0 / 0.06)', _dark: 'none' }}
        css={{ containerType: 'inline-size', '& > *': { flexShrink: 0 } }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && range && !open) cancelRange();
        }}
      >
        {!isCollapsed && (
          <Stack id={controlsId} gap={0}>
            <Text
              role="status"
              fontSize="sm"
              color="fg.muted"
              lineClamp={2}
              overflowWrap="anywhere"
              mb={hasStatusMessage ? 2 : 0}
            >
              {isDeleteMode && t('editor.tapToDelete')}
              {selectedTag &&
                (rangeLabel ? (
                  <>
                    {isDuplicate ? t('editor.duplicateTag') : rangeLabel} ·{' '}
                    <span
                      lang="en"
                      data-ph-mask={selectedAnalysis?.source === 'user' ? '' : undefined}
                    >
                      {sentence?.slice(begin, end).join(' ')}
                    </span>
                  </>
                ) : (
                  t('editor.pickRange')
                ))}
            </Text>
            {feedback?.interaction === 'tap' && feedback.reason === 'crossing' && (
              <Alert.Root
                role="alert"
                status="warning"
                colorPalette="yellow"
                px={3}
                py={2}
                mb={2}
                gap={2}
              >
                <Alert.Indicator aria-hidden />
                <Alert.Description>{t('editor.tapCrossingRange')}</Alert.Description>
              </Alert.Root>
            )}
            <HStack
              gap={2}
              css={{
                '@container (max-width: 24rem)': {
                  '& > button': { px: 2, fontSize: 'sm' },
                },
                '@container (max-width: 17.5rem)': {
                  flexWrap: 'wrap',
                  '& > :first-of-type': { flex: '1 1 100%' },
                },
              }}
            >
              <Drawer.Trigger asChild>
                <Button
                  flex={1}
                  minW={0}
                  minH="max(44px, 2.5rem)"
                  px={3}
                  bg="bg"
                  justifyContent="space-between"
                  aria-label={
                    tagName ? t('editor.currentTag', { tag: tagName }) : t('editor.chooseTag')
                  }
                  disabled={!sentence}
                  ref={triggerRef}
                >
                  <Text as="span" truncate>
                    {tagName ?? t('editor.chooseTag')}
                  </Text>
                  <Icon as={ChevronUp} boxSize={4} flexShrink={0} aria-hidden />
                </Button>
              </Drawer.Trigger>
              <Button
                minH="max(44px, 2.5rem)"
                px={3}
                maxW="full"
                colorPalette={range ? 'teal' : 'gray'}
                variant={range ? 'solid' : 'surface'}
                disabled={!range || !selectedTag || isDuplicate}
                onClick={() => {
                  applyTag(begin, end, 'tap');
                  focusSentence();
                }}
              >
                {t('editor.apply')}
              </Button>
              <Button
                minH="max(44px, 2.5rem)"
                px={3}
                maxW="full"
                minW="44px"
                variant="subtle"
                aria-label={canFinish ? undefined : t('editor.clearSelection')}
                disabled={!range && !canFinish}
                onClick={() => {
                  if (canFinish) setSelectedTag(null);
                  cancelRange();
                }}
              >
                <Box as="span" css={{ '@container (max-width: 24rem)': { display: 'none' } }}>
                  {canFinish ? t('editor.finishTagging') : t('editor.clearSelection')}
                </Box>
                <Box
                  as="span"
                  display="none"
                  css={{ '@container (max-width: 24rem)': { display: 'block' } }}
                >
                  {canFinish ? t('editor.finishTagging') : t('editor.clearSelectionShort')}
                </Box>
              </Button>
            </HStack>
          </Stack>
        )}
        <HStack
          justify="space-between"
          align={isCollapsed ? 'center' : 'end'}
          minH={isCollapsed ? undefined : '44px'}
          gap={isCollapsed ? 0 : 'var(--editor-action-gap)'}
          css={{
            '--editor-action-gap': 'var(--chakra-spacing-2)',
            '@container (max-width: 19.5rem)': {
              '--editor-action-gap': '4px',
            },
          }}
        >
          {!isCollapsed && <EditorActions id={actionsId} isTapMode />}
          <Tooltip
            label={t('editor.collapseToolbar')}
            openDelay={CONTROL_OPEN_POPUP_DELAY}
            disabled={isCollapsed}
          >
            <Button
              variant="ghost"
              w={isCollapsed ? 'full' : undefined}
              minW={isCollapsed ? 0 : '44px'}
              minH={isCollapsed ? 'max(48px, 3rem)' : '44px'}
              h={isCollapsed ? 'auto' : '44px'}
              px={isCollapsed ? 4 : 0}
              py={isCollapsed ? 2 : 0}
              gap={isCollapsed ? 2 : 0}
              justifyContent={isCollapsed ? 'space-between' : 'center'}
              alignItems="center"
              textAlign={isCollapsed ? 'start' : undefined}
              borderRadius={isCollapsed ? 0 : 'md'}
              flexShrink={isCollapsed ? undefined : 0}
              color="fg.muted"
              _hover={{ bg: 'transparent' }}
              _expanded={{ bg: 'transparent' }}
              _active={
                isCollapsed
                  ? { bg: 'blackAlpha.100', color: 'fg', _dark: { bg: 'whiteAlpha.100' } }
                  : { bg: 'bg.emphasized', color: 'fg', transform: 'scale(0.95)' }
              }
              _focusVisible={isCollapsed ? { outlineOffset: '-2px' } : undefined}
              transition="background-color 140ms ease, color 140ms ease, transform 120ms cubic-bezier(0.23, 1, 0.32, 1)"
              _motionReduce={{ transition: 'none', _active: { transform: 'none' } }}
              css={{
                '@media (hover: hover) and (pointer: fine)': {
                  '&:hover': isCollapsed
                    ? { bg: 'blackAlpha.50', color: 'fg', _dark: { bg: 'whiteAlpha.50' } }
                    : { bg: 'bg.muted', color: 'fg' },
                },
              }}
              aria-label={isCollapsed ? undefined : t('editor.collapseToolbar')}
              aria-expanded={!isCollapsed}
              aria-controls={isCollapsed ? undefined : `${controlsId} ${actionsId}`}
              onClick={toggleCollapsed}
            >
              {isCollapsed && (
                <>
                  <CollapsedToolbarSummary
                    selectedTag={selectedTag}
                    tagName={tagName}
                    rangeLabel={rangeLabel}
                    isDeleteMode={isDeleteMode}
                    isTouched={isTouched}
                  />
                  <VisuallyHidden>{t('editor.expandToolbar')}</VisuallyHidden>
                </>
              )}
              <Box
                as="span"
                display="inline-flex"
                alignItems="center"
                justifyContent="center"
                w={isCollapsed ? '44px' : undefined}
                flexShrink={0}
                aria-hidden
              >
                <Icon
                  as={ChevronDown}
                  boxSize={5}
                  transform={isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)'}
                  transition="transform 160ms cubic-bezier(0.23, 1, 0.32, 1)"
                  _motionReduce={{ transition: 'none' }}
                />
              </Box>
            </Button>
          </Tooltip>
        </HStack>
      </Stack>
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content
            borderTopRadius="xl"
            maxH="85dvh"
            bg="bg.overlayPanel"
            pl="env(safe-area-inset-left, 0px)"
            pr="env(safe-area-inset-right, 0px)"
            pb="env(safe-area-inset-bottom, 0px)"
          >
            <Drawer.Header pr={16}>
              <Drawer.Title>{t('editor.chooseTag')}</Drawer.Title>
            </Drawer.Header>
            <Drawer.CloseTrigger asChild>
              <CloseButton
                aria-label={t('editor.closeTagPicker')}
                boxSize="44px"
                right="calc(var(--chakra-spacing-2) + env(safe-area-inset-right, 0px))"
              >
                <X />
              </CloseButton>
            </Drawer.CloseTrigger>
            <Drawer.Body px={{ base: 3, sm: 6 }} overscrollBehavior="contain">
              <TagListAccordion
                disabledTagLabels={appliedTags}
                onTagSelect={(tag) => {
                  if (selectedTag?.elementId === tag.elementId) setSelectedTag(null);
                  else setSelectedTag(tag, { preserveRange: true });
                  returnToSentence.current = true;
                  onClose();
                }}
              />
            </Drawer.Body>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
