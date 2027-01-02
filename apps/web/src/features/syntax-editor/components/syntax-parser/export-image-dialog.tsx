import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Drawer,
  Flex,
  Icon,
  Portal,
  SegmentGroup,
  Stack,
  Switch,
  Text,
} from '@chakra-ui/react';
import {
  Download,
  ImageDown,
  type LucideIcon,
  Moon,
  MoveHorizontal,
  Share2,
  Sun,
  WrapText,
  X,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getConstituentTranslation } from '@/features/syntax-editor/helpers/constituent-translation';
import {
  canShareImageFile,
  downloadImageBlob,
  type RenderAnalysisImageOptions,
  type RenderedImageDimensions,
  renderAnalysisImageBlob,
  renderAnalysisImageToCanvas,
  shareImageBlob,
  waitForExportFonts,
} from '@/features/syntax-editor/helpers/export-analysis-image';
import {
  collectVisibleExportSegments,
  createExportImageFilename,
  type ExportImageLayoutMode,
  type ExportImageTheme,
} from '@/features/syntax-editor/helpers/export-image-layout';
import {
  areAllOverviewTagsVisible,
  getOverviewDetails,
} from '@/features/syntax-editor/helpers/overview-details';
import type { TAnalysis, TSegment } from '@/features/syntax-editor/types/analysis';
import { showToast } from '@/lib/toast';

type TagMode = 'current' | 'collapsed' | 'expanded';
type OverviewDetails = ReturnType<typeof getOverviewDetails>;

interface ExportImageControlProps {
  analysis: TAnalysis;
  segment: TSegment;
  overviewDetails?: OverviewDetails;
  overviewBaseline?: OverviewDetails;
  allTagsVisible: boolean;
  showFullTagNames: boolean;
  disabled: boolean;
  isTapMode: boolean;
  translation?: string;
  defaultIncludeTranslation: boolean;
}

const SEGMENT_GROUP_STYLES = {
  minW: 0,
  maxW: 'full',
  p: '3px',
  gap: '2px',
  borderRadius: 'lg',
  borderWidth: '1px',
  borderColor: 'border',
  boxShadow: 'none',
  bg: { base: 'gray.100', _dark: 'bg' },
  css: {
    '--segment-radius': 'radii.md',
    '--segment-indicator-bg': {
      _light: 'colors.white',
      _dark: 'color-mix(in srgb, {colors.teal.800} 75%, {colors.gray.900})',
    },
    '--segment-indicator-shadow': {
      _light: '0 1px 2px rgba(0, 0, 0, 0.08), inset 0 0 0 1px rgba(13, 148, 136, 0.32)',
      _dark: 'inset 0 0 0 1px rgba(94, 234, 212, 0.35)',
    },
  },
} as const;

const SEGMENT_ITEM_STYLES = {
  gap: 1.5,
  fontWeight: 'medium',
  color: 'fg.muted',
  transitionProperty: 'color',
  transitionDuration: '140ms',
  _motionReduce: { transition: 'none' },
  minW: 0,
  overflowWrap: 'anywhere',
  whiteSpace: 'normal',
  _before: { display: 'none' },
  _hover: { color: 'fg' },
  _checked: {
    fontWeight: 'semibold',
    color: { base: 'teal.fg', _dark: 'teal.200' },
  },
} as const;
const PRIMARY_TEAL_BUTTON_STYLES = {
  variant: 'solid' as const,
  colorPalette: 'teal',
  _light: {
    bg: 'teal.action',
    color: 'white',
    _hover: { bg: 'color-mix(in srgb, {colors.teal.action} 80%, {colors.teal.700})' },
  },
  _dark: { bg: 'teal.accent', color: 'teal.950', _hover: { bg: 'teal.400' } },
};

function ExportOptionGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  isTapMode,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
  isTapMode: boolean;
}) {
  const labelId = useId();
  return (
    <Stack gap={1.5} minW={0} maxW="full">
      <Text id={labelId} fontSize="xs" fontWeight="semibold" color="fg.muted">
        {label}
      </Text>
      <SegmentGroup.Root
        size="sm"
        aria-labelledby={labelId}
        value={value}
        onValueChange={({ value }) => {
          const option = options.find((option) => option.value === value);
          if (option) onChange(option.value);
        }}
        {...SEGMENT_GROUP_STYLES}
      >
        <SegmentGroup.Indicator _motionReduce={{ transition: 'none!' }} />
        {options.map(({ value, label, icon }) => (
          <SegmentGroup.Item
            key={value}
            value={value}
            h="auto"
            minH={isTapMode ? 11 : 8}
            py={1}
            {...SEGMENT_ITEM_STYLES}
            px={options.length === 3 ? 2 : 3}
          >
            {icon && <Icon as={icon} boxSize={3.5} aria-hidden />}
            <SegmentGroup.ItemText>{label}</SegmentGroup.ItemText>
            <SegmentGroup.ItemHiddenInput />
          </SegmentGroup.Item>
        ))}
      </SegmentGroup.Root>
    </Stack>
  );
}

export default function ExportImageControl({
  analysis,
  segment,
  overviewDetails,
  overviewBaseline,
  allTagsVisible,
  showFullTagNames,
  disabled,
  isTapMode,
  translation,
  defaultIncludeTranslation,
}: ExportImageControlProps) {
  const { t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  const [exportTheme, setExportTheme] = useState<ExportImageTheme>('dark');
  const [layoutMode, setLayoutMode] = useState<ExportImageLayoutMode>('wrap');
  const [includeTranslation, setIncludeTranslation] = useState(false);
  const [dimensions, setDimensions] = useState<RenderedImageDimensions | null>(null);
  const [activeAction, setActiveAction] = useState<'download' | 'share' | null>(null);
  const [tagMode, setTagMode] = useState<TagMode>('current');

  const hasTranslation = Boolean(translation?.trim());
  const canShare = isTapMode && canShareImageFile();
  const isUserSentence = analysis.source === 'user';

  const initialTagMode = useMemo(() => {
    if (
      !overviewBaseline ||
      !overviewDetails ||
      areAllOverviewTagsVisible(segment, overviewBaseline)
    ) {
      return undefined;
    }
    if (allTagsVisible) return 'expanded';
    // A collapsed parent can hide a child whose toggle is still active.
    for (const [id, { tags }] of overviewDetails) {
      if (tags.length > (overviewBaseline.get(id)?.tags.length ?? 0)) return 'current';
    }
    return 'collapsed';
  }, [segment, overviewBaseline, overviewDetails, allTagsVisible]);

  const exportDetails = useMemo(() => {
    if (!initialTagMode || tagMode === initialTagMode) return overviewDetails;
    if (tagMode === 'collapsed') return overviewBaseline;
    if (tagMode === 'expanded') return getOverviewDetails(segment, new Set(), true);
    return overviewDetails;
  }, [segment, overviewDetails, overviewBaseline, initialTagMode, tagMode]);

  const visibleSegments = useMemo(
    () =>
      collectVisibleExportSegments(segment, exportDetails, (tag) =>
        showFullTagNames ? getConstituentTranslation(t, tag).name : tag.abbreviation,
      ),
    [segment, exportDetails, showFullTagNames, t],
  );

  const renderOptions = useMemo<RenderAnalysisImageOptions>(
    () => ({
      tokens: analysis.sentence,
      segments: visibleSegments,
      theme: exportTheme,
      layoutMode,
      translation: includeTranslation && hasTranslation ? translation : undefined,
      translationHeading:
        includeTranslation && hasTranslation ? t('explanation.translation') : undefined,
    }),
    [
      analysis.sentence,
      visibleSegments,
      exportTheme,
      layoutMode,
      includeTranslation,
      hasTranslation,
      translation,
      t,
    ],
  );

  const handleOpen = () => {
    setExportTheme(resolvedTheme === 'light' ? 'light' : 'dark');
    setLayoutMode('wrap');
    setTagMode(initialTagMode ?? 'current');
    setIncludeTranslation(hasTranslation && defaultIncludeTranslation);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const drawPreview = () => {
      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;
      try {
        const nextDimensions = renderAnalysisImageToCanvas(canvas, renderOptions);
        setDimensions(nextDimensions);
      } catch {
        setDimensions(null);
      }
    };

    const frameId = window.requestAnimationFrame(() => {
      drawPreview();
      void waitForExportFonts().then(drawPreview);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
    };
  }, [open, renderOptions]);

  const handleDownload = useCallback(async () => {
    setActiveAction('download');
    try {
      const { blob } = await renderAnalysisImageBlob(renderOptions);
      const filename = createExportImageFilename(analysis.sentence);
      downloadImageBlob(blob, filename);
      setOpen(false);
      showToast({ title: t('editor.exportImageSaved'), status: 'success' });
    } catch {
      showToast({ title: t('editor.exportImageError'), status: 'error' });
    } finally {
      setActiveAction(null);
    }
  }, [analysis.sentence, renderOptions, t]);

  const handleShare = useCallback(async () => {
    setActiveAction('share');
    try {
      const { blob } = await renderAnalysisImageBlob(renderOptions);
      const filename = createExportImageFilename(analysis.sentence);
      const result = await shareImageBlob(blob, filename, 'Syntax Analyzer');
      if (result === 'shared') {
        setOpen(false);
      } else if (result === 'unsupported') {
        downloadImageBlob(blob, filename);
        setOpen(false);
        showToast({ title: t('editor.exportImageSaved'), status: 'success' });
      }
    } catch {
      showToast({ title: t('editor.exportImageError'), status: 'error' });
    } finally {
      setActiveAction(null);
    }
  }, [analysis.sentence, renderOptions, t]);

  const previewBody = (
    <Stack gap={4}>
      <Stack gap={2}>
        <Box
          bg={{ base: 'gray.100', _dark: 'bg.panel' }}
          borderWidth="1px"
          borderColor="border"
          borderRadius="lg"
          p={{ base: 2.5, sm: 4 }}
          overflowX="auto"
          data-ph-mask={isUserSentence ? '' : undefined}
        >
          <Flex justify="center" minW={0}>
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={t('editor.exportImagePreview')}
              style={{
                width: dimensions ? `${dimensions.cssWidth}px` : undefined,
                maxWidth: '100%',
                height: 'auto',
                display: 'block',
                borderRadius: 'var(--chakra-radii-md)',
              }}
            />
          </Flex>
        </Box>
        {dimensions && (
          <Text fontSize="xs" color="fg.muted" textAlign="end" fontVariantNumeric="tabular-nums">
            {dimensions.width} × {dimensions.height} px
          </Text>
        )}
      </Stack>

      <Flex align="end" justify="space-between" wrap="wrap" gapX={5} gapY={3}>
        <Flex
          display={isTapMode && initialTagMode ? 'contents' : 'flex'}
          align="end"
          wrap="wrap"
          gapX={5}
          gapY={3}
        >
          <ExportOptionGroup<ExportImageTheme>
            label={t('editor.exportImageTheme')}
            value={exportTheme}
            onChange={setExportTheme}
            isTapMode={isTapMode}
            options={[
              { value: 'dark', label: t('editor.exportImageThemeDark'), icon: Moon },
              { value: 'light', label: t('editor.exportImageThemeLight'), icon: Sun },
            ]}
          />
          <ExportOptionGroup<ExportImageLayoutMode>
            label={t('editor.exportImageLayout')}
            value={layoutMode}
            onChange={setLayoutMode}
            isTapMode={isTapMode}
            options={[
              { value: 'wrap', label: t('editor.exportImageLayoutWrap'), icon: WrapText },
              { value: 'single', label: t('editor.exportImageLayoutSingle'), icon: MoveHorizontal },
            ]}
          />
          {initialTagMode && (
            <ExportOptionGroup<TagMode>
              label={t('editor.exportImageTags')}
              value={tagMode}
              onChange={setTagMode}
              isTapMode={isTapMode}
              options={[
                ...(initialTagMode === 'current'
                  ? [{ value: 'current' as const, label: t('editor.exportImageTagsCurrent') }]
                  : []),
                { value: 'collapsed', label: t('editor.exportImageTagsCollapsed') },
                { value: 'expanded', label: t('editor.exportImageTagsExpanded') },
              ]}
            />
          )}
        </Flex>

        {hasTranslation && (
          <Switch.Root
            minH={isTapMode ? '44px' : '40px'}
            cursor="pointer"
            colorPalette="teal"
            checked={includeTranslation}
            onCheckedChange={({ checked }) => setIncludeTranslation(checked)}
          >
            <Switch.HiddenInput role="switch" />
            <Switch.Label fontSize="sm" fontWeight="medium">
              {t('editor.exportImageIncludeTranslation')}
            </Switch.Label>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Root>
        )}
      </Flex>
    </Stack>
  );

  const footerActions = (
    <Flex
      w="full"
      justify="end"
      wrap="wrap"
      gap={2}
      css={{
        '& > button': {
          flex: { base: '1 0 auto', sm: '0 0 auto' },
          minH: isTapMode ? '44px' : 10,
          maxW: 'full',
          h: 'auto',
          py: 2,
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
        },
      }}
    >
      {canShare ? (
        <>
          <Button
            type="button"
            variant="subtle"
            css={{ '--subtle-button-bg': 'colors.bg.overlayButton' }}
            disabled={activeAction !== null}
            loading={activeAction === 'download'}
            onClick={() => void handleDownload()}
          >
            <Icon as={Download} aria-hidden />
            {t('editor.exportImageDownload')}
          </Button>
          <Button
            type="button"
            {...PRIMARY_TEAL_BUTTON_STYLES}
            disabled={activeAction !== null}
            loading={activeAction === 'share'}
            onClick={() => void handleShare()}
          >
            <Icon as={Share2} aria-hidden />
            {t('editor.exportImageShare')}
          </Button>
        </>
      ) : (
        <>
          <Button
            type="button"
            variant="subtle"
            css={{ '--subtle-button-bg': 'colors.bg.overlayButton' }}
            disabled={activeAction !== null}
            onClick={() => setOpen(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            {...PRIMARY_TEAL_BUTTON_STYLES}
            disabled={activeAction !== null}
            loading={activeAction === 'download'}
            onClick={() => void handleDownload()}
          >
            <Icon as={Download} aria-hidden />
            {t('editor.exportImageDownload')}
          </Button>
        </>
      )}
    </Flex>
  );

  const triggerButton = (
    <Button
      ref={triggerRef}
      type="button"
      variant="plain"
      minH={11}
      color="fg"
      _hover={{ color: 'teal.fg' }}
      disabled={disabled || analysis.sentence.length === 0}
      onClick={handleOpen}
    >
      <Icon as={ImageDown} boxSize={5} aria-hidden />
      {t('editor.exportImage')}
    </Button>
  );

  if (isTapMode) {
    return (
      <>
        {triggerButton}
        <Drawer.Root
          open={open}
          onOpenChange={({ open: nextOpen }) => setOpen(nextOpen)}
          placement="bottom"
          restoreFocus
          finalFocusEl={() => triggerRef.current}
          lazyMount
          unmountOnExit
        >
          <Portal>
            <Drawer.Backdrop />
            <Drawer.Positioner>
              <Drawer.Content
                borderTopRadius="xl"
                maxH="90dvh"
                bg="bg.overlayPanel"
                pl="env(safe-area-inset-left, 0px)"
                pr="env(safe-area-inset-right, 0px)"
                pb="env(safe-area-inset-bottom, 0px)"
              >
                <Drawer.Header pe={14}>
                  <Drawer.Title>{t('editor.exportImage')}</Drawer.Title>
                </Drawer.Header>
                <Drawer.CloseTrigger asChild>
                  <CloseButton
                    aria-label={t('common.close')}
                    boxSize="44px"
                    right="calc(var(--chakra-spacing-2) + env(safe-area-inset-right, 0px))"
                  >
                    <X />
                  </CloseButton>
                </Drawer.CloseTrigger>
                <Drawer.Body px={{ base: 4, sm: 6 }} pb={3} overscrollBehavior="contain">
                  {previewBody}
                </Drawer.Body>
                <Drawer.Footer px={{ base: 4, sm: 6 }} pt={2} pb={4}>
                  {footerActions}
                </Drawer.Footer>
              </Drawer.Content>
            </Drawer.Positioner>
          </Portal>
        </Drawer.Root>
      </>
    );
  }

  return (
    <>
      {triggerButton}
      <Dialog.Root
        open={open}
        onOpenChange={({ open: nextOpen }) => setOpen(nextOpen)}
        placement="center"
        scrollBehavior="inside"
        size="xl"
        restoreFocus
        finalFocusEl={() => triggerRef.current}
        lazyMount
        unmountOnExit
      >
        <Portal>
          <Dialog.Backdrop bg="blackAlpha.600" />
          <Dialog.Positioner px="16px">
            <Dialog.Content
              maxW="48rem"
              maxH="calc(100% - 32px)"
              bg="bg.overlayPanel"
              borderRadius="md"
              css={{ '--dialog-padding': 'min(1.5rem, 6vw)' }}
            >
              <Dialog.Header pt={4} ps="var(--dialog-padding)" pe={14}>
                <Dialog.Title fontSize="lg" fontWeight="bold" lineHeight="base">
                  {t('editor.exportImage')}
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.CloseTrigger asChild>
                <CloseButton
                  size="sm"
                  insetEnd={3}
                  aria-label={t('common.close')}
                  _icon={{ boxSize: 5 }}
                >
                  <X />
                </CloseButton>
              </Dialog.CloseTrigger>
              <Dialog.Body px="var(--dialog-padding)" pb={2} overscrollBehavior="contain">
                {previewBody}
              </Dialog.Body>
              <Dialog.Footer px="var(--dialog-padding)" pt={3} pb={4}>
                {footerActions}
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  );
}
