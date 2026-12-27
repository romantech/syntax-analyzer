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
import { Download, ImageDown, Moon, MoveHorizontal, Share2, Sun, WrapText, X } from 'lucide-react';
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
import type { getOverviewDetails } from '@/features/syntax-editor/helpers/overview-details';
import type { TAnalysis, TSegment } from '@/features/syntax-editor/types/analysis';
import { showToast } from '@/lib/toast';

interface ExportImageControlProps {
  analysis: TAnalysis;
  segment: TSegment;
  overviewDetails: ReturnType<typeof getOverviewDetails> | undefined;
  showFullTagNames: boolean;
  disabled: boolean;
  isTapMode: boolean;
  translation?: string;
  defaultIncludeTranslation: boolean;
}

const SEGMENT_GROUP_STYLES = {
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
  px: 3,
  gap: 1.5,
  fontWeight: 'medium',
  color: 'fg.muted',
  transitionProperty: 'color',
  transitionDuration: '140ms',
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

export default function ExportImageControl({
  analysis,
  segment,
  overviewDetails,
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
  const themeLabelId = useId();
  const layoutLabelId = useId();

  const hasTranslation = Boolean(translation?.trim());
  const canShare = isTapMode && canShareImageFile();
  const isUserSentence = analysis.source === 'user';

  const visibleSegments = useMemo(
    () =>
      collectVisibleExportSegments(segment, overviewDetails, (tag) =>
        showFullTagNames ? getConstituentTranslation(t, tag).name : tag.abbreviation,
      ),
    [segment, overviewDetails, showFullTagNames, t],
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
          bg={{ base: 'gray.100', _dark: '#18181b' }}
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
                borderRadius: '10px',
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
        <Flex align="end" wrap="wrap" gapX={5} gapY={3}>
          <Stack gap={1.5}>
            <Text id={themeLabelId} fontSize="xs" fontWeight="semibold" color="fg.muted">
              {t('editor.exportImageTheme')}
            </Text>
            <SegmentGroup.Root
              size="sm"
              aria-labelledby={themeLabelId}
              value={exportTheme}
              onValueChange={({ value }) => {
                if (value === 'dark' || value === 'light') setExportTheme(value);
              }}
              {...SEGMENT_GROUP_STYLES}
            >
              <SegmentGroup.Indicator />
              {(
                [
                  { value: 'dark', label: t('editor.exportImageThemeDark'), icon: Moon },
                  { value: 'light', label: t('editor.exportImageThemeLight'), icon: Sun },
                ] as const
              ).map(({ value, label, icon }) => (
                <SegmentGroup.Item
                  key={value}
                  value={value}
                  h={isTapMode ? 9 : 8}
                  {...SEGMENT_ITEM_STYLES}
                >
                  <Icon as={icon} boxSize={3.5} aria-hidden />
                  <SegmentGroup.ItemText>{label}</SegmentGroup.ItemText>
                  <SegmentGroup.ItemHiddenInput />
                </SegmentGroup.Item>
              ))}
            </SegmentGroup.Root>
          </Stack>

          <Stack gap={1.5}>
            <Text id={layoutLabelId} fontSize="xs" fontWeight="semibold" color="fg.muted">
              {t('editor.exportImageLayout')}
            </Text>
            <SegmentGroup.Root
              size="sm"
              aria-labelledby={layoutLabelId}
              value={layoutMode}
              onValueChange={({ value }) => {
                if (value === 'wrap' || value === 'single') setLayoutMode(value);
              }}
              {...SEGMENT_GROUP_STYLES}
            >
              <SegmentGroup.Indicator />
              {(
                [
                  { value: 'wrap', label: t('editor.exportImageLayoutWrap'), icon: WrapText },
                  {
                    value: 'single',
                    label: t('editor.exportImageLayoutSingle'),
                    icon: MoveHorizontal,
                  },
                ] as const
              ).map(({ value, label, icon }) => (
                <SegmentGroup.Item
                  key={value}
                  value={value}
                  h={isTapMode ? 9 : 8}
                  {...SEGMENT_ITEM_STYLES}
                >
                  <Icon as={icon} boxSize={3.5} aria-hidden />
                  <SegmentGroup.ItemText>{label}</SegmentGroup.ItemText>
                  <SegmentGroup.ItemHiddenInput />
                </SegmentGroup.Item>
              ))}
            </SegmentGroup.Root>
          </Stack>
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
