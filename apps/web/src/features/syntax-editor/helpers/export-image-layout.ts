import type { TSegment } from '../types/analysis.ts';
import type { ConstituentType, TConstituent } from '../types/constituent.ts';
import type { getOverviewDetails } from './overview-details.ts';

export type ExportImageTheme = 'dark' | 'light';
export type ExportImageLayoutMode = 'wrap' | 'single';

export interface VisibleExportTag {
  label: string;
  type: ConstituentType;
}

export interface VisibleExportSegment {
  id: number;
  begin: number;
  end: number;
  tags: VisibleExportTag[];
}

export interface MeasuredToken {
  index: number;
  token: string;
  x: number;
  width: number;
  colorType?: ConstituentType;
}

export interface ExportPillRow {
  items: { text: string; type: ConstituentType; width: number }[];
  width: number;
}

export interface ExportPillLayout {
  left: number;
  top: number;
  width: number;
  height: number;
  primaryType: ConstituentType;
  rows: ExportPillRow[];
}

export interface ExportLineSegmentLayout {
  id: number;
  begin: number;
  end: number;
  x1: number;
  x2: number;
  level: number;
  isMultiToken: boolean;
  startsHere: boolean;
  endsHere: boolean;
  primaryType: ConstituentType;
  bracketY: number;
  pill: ExportPillLayout | null;
}

export interface ExportVisualLineLayout {
  begin: number;
  end: number;
  y: number;
  height: number;
  tokens: MeasuredToken[];
  segments: ExportLineSegmentLayout[];
}

export interface ExportTranslationLayout {
  dividerY: number;
  headingY: number;
  heading: string;
  lines: string[];
  firstLineY: number;
  lineHeight: number;
}

export interface ExportFooterLayout {
  dividerY: number;
  baselineY: number;
  brandName: string;
  serviceUrl: string;
}

export interface ExportImageLayout {
  width: number;
  height: number;
  contentX: number;
  contentWidth: number;
  tokenFontSize: number;
  tokenBaselineOffset: number;
  labelFontSize: number;
  pillRowHeight: number;
  pillPadX: number;
  pillPadY: number;
  pillSeparatorWidth: number;
  translationFontSize: number;
  lines: ExportVisualLineLayout[];
  translation: ExportTranslationLayout | null;
  footer: ExportFooterLayout;
}

export interface ExportImageLayoutInput {
  tokens: readonly string[];
  segments: readonly VisibleExportSegment[];
  layoutMode: ExportImageLayoutMode;
  translation?: string;
  translationHeading?: string;
  maxContentWidth?: number;
  measureToken: (token: string) => number;
  measureLabel: (text: string) => number;
  measureTranslation: (text: string) => number;
}

const DEFAULT_MAX_CONTENT_WIDTH = 760;
const MIN_CONTENT_WIDTH = 520;
const CARD_PADDING_X = 36;
const CARD_PADDING_TOP = 34;
const CARD_PADDING_BOTTOM = 22;
const WORD_GAP = 10;
const TOKEN_FONT_SIZE = 25;
const TOKEN_BASELINE_OFFSET = 29;
const LABEL_FONT_SIZE = 12.5;
const PILL_PAD_X = 9;
const PILL_PAD_Y = 5;
const PILL_ROW_HEIGHT = 17;
const PILL_GAP_X = 6;
const PILL_GAP_Y = 6;
const FIRST_LABEL_ROW_TOP = TOKEN_BASELINE_OFFSET + 14;
const LEVEL_STEP = 34;
const LINE_GAP = 24;
const TRANSLATION_FONT_SIZE = 15.5;
const TRANSLATION_LINE_HEIGHT = 24;
const FOOTER_HEIGHT = 48;

export const EXPORT_BRAND_NAME = 'Syntax Analyzer';
export const EXPORT_SERVICE_URL = 'syntax-analyzer.romantech.net';

const ATTACH_PREVIOUS_PATTERN = /^[.,!?:;)\]]+$/;
const ATTACH_NEXT_PATTERN = /^[([«“‘]+$/;

function attachesToPrevious(token?: string) {
  return Boolean(token && ATTACH_PREVIOUS_PATTERN.test(token));
}

function attachesToNext(token?: string) {
  return Boolean(token && ATTACH_NEXT_PATTERN.test(token));
}

function hasSpaceBetween(previous: string, current: string) {
  return !attachesToPrevious(current) && !attachesToNext(previous);
}

/**
 * Extracts currently visible syntax segments matching the live SyntaxParser view
 * (respecting collapsed/expanded overview tags and full vs abbreviated label mode).
 */
export function collectVisibleExportSegments(
  root: TSegment,
  overviewDetails: ReturnType<typeof getOverviewDetails> | undefined,
  formatTag: (tag: TConstituent) => string,
): VisibleExportSegment[] {
  const result: VisibleExportSegment[] = [];

  const visit = (segment: TSegment) => {
    const rawTags = overviewDetails
      ? (overviewDetails.get(segment.id)?.tags ?? [])
      : segment.constituents;

    if (segment.constituents.length > 0 && rawTags.length > 0) {
      result.push({
        id: segment.id,
        begin: segment.begin,
        end: segment.end,
        tags: rawTags.map((tag) => ({ label: formatTag(tag), type: tag.type })),
      });
    }

    for (const child of segment.children) visit(child);
  };

  visit(root);
  return result;
}

/**
 * Wraps text for both space-delimited languages (Korean/English) and
 * spaceless CJK scripts (Japanese/Chinese) without overflowing maxWidth.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (sample: string) => number,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const lines: string[] = [];
  for (const paragraph of trimmed.split(/\r?\n/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;

    let current = '';
    const flushLongWord = (word: string) => {
      let chunk = '';
      for (const char of Array.from(word)) {
        const candidate = chunk + char;
        if (chunk && measure(candidate) > maxWidth) {
          lines.push(chunk);
          chunk = char;
        } else {
          chunk = candidate;
        }
      }
      current = chunk;
    };

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
        current = '';
      }

      if (measure(word) <= maxWidth) {
        current = word;
      } else {
        flushLongWord(word);
      }
    }

    if (current) lines.push(current);
  }

  return lines;
}

function measurePill(
  tags: readonly VisibleExportTag[],
  spanWidth: number,
  maxPillWidth: number,
  separatorWidth: number,
  measureLabel: (text: string) => number,
): { rows: ExportPillRow[]; width: number; height: number } {
  const measuredItems = tags.map((tag) => ({
    text: tag.label,
    type: tag.type,
    width: measureLabel(tag.label),
  }));

  const inlineContentWidth =
    measuredItems.reduce((sum, item) => sum + item.width, 0) +
    Math.max(0, measuredItems.length - 1) * separatorWidth;
  const inlineTotalWidth = Math.max(28, Math.ceil(inlineContentWidth + PILL_PAD_X * 2));

  // Stack multi-tag labels vertically when horizontal grouping would spill wide past the span.
  const shouldStack =
    measuredItems.length > 1 &&
    (inlineTotalWidth > maxPillWidth || inlineTotalWidth > Math.max(spanWidth + 24, 150));

  if (!shouldStack) {
    return {
      rows: [{ items: measuredItems, width: inlineContentWidth }],
      width: inlineTotalWidth,
      height: PILL_ROW_HEIGHT + PILL_PAD_Y * 2,
    };
  }

  const rows: ExportPillRow[] = measuredItems.map((item) => ({
    items: [item],
    width: item.width,
  }));
  const widestRow = Math.max(...rows.map((row) => row.width));
  return {
    rows,
    width: Math.max(28, Math.ceil(widestRow + PILL_PAD_X * 2)),
    height: rows.length * PILL_ROW_HEIGHT + PILL_PAD_Y * 2,
  };
}

function resolveTokenColorType(
  tokenIndex: number,
  segments: readonly VisibleExportSegment[],
): ConstituentType | undefined {
  let innermost: VisibleExportSegment | undefined;
  for (const segment of segments) {
    if (tokenIndex < segment.begin || tokenIndex >= segment.end) continue;
    const span = segment.end - segment.begin;
    const bestSpan = innermost ? innermost.end - innermost.begin : Number.POSITIVE_INFINITY;
    if (span <= bestSpan) innermost = segment;
  }
  return innermost?.tags[0]?.type;
}

function packVisualLines(
  tokens: readonly string[],
  tokenWidths: readonly number[],
  segments: readonly VisibleExportSegment[],
  layoutMode: ExportImageLayoutMode,
  maxContentWidth: number,
): { ranges: { begin: number; end: number }[]; contentWidth: number } {
  if (!tokens.length) {
    return { ranges: [], contentWidth: MIN_CONTENT_WIDTH };
  }

  const measureRangeWidth = (begin: number, end: number) => {
    let width = 0;
    for (let i = begin; i < end; i++) {
      if (i > begin && hasSpaceBetween(tokens[i - 1], tokens[i])) width += WORD_GAP;
      width += tokenWidths[i];
    }
    return width;
  };

  if (layoutMode === 'single') {
    const fullWidth = measureRangeWidth(0, tokens.length);
    return {
      ranges: [{ begin: 0, end: tokens.length }],
      contentWidth: Math.max(MIN_CONTENT_WIDTH, Math.ceil(fullWidth + 16)),
    };
  }

  // Prefer breaking at top-level segment boundaries and right after punctuation.
  const topSegments = segments.filter(
    (segment) =>
      !segments.some(
        (other) => other !== segment && other.begin <= segment.begin && other.end >= segment.end,
      ),
  );
  const preferredBreaks = new Set<number>();
  for (const segment of topSegments) {
    preferredBreaks.add(segment.begin);
    preferredBreaks.add(segment.end);
  }
  tokens.forEach((token, index) => {
    if (attachesToPrevious(token)) preferredBreaks.add(index + 1);
  });

  const ranges: { begin: number; end: number }[] = [];
  let lineStart = 0;
  let widestLine = 0;

  while (lineStart < tokens.length) {
    let bestEnd = lineStart + 1;
    // Keep trailing punctuation attached to the first token if a single word already exceeds maxWidth.
    while (bestEnd < tokens.length && attachesToPrevious(tokens[bestEnd])) bestEnd++;

    let lastPreferred = -1;
    for (let end = bestEnd; end <= tokens.length; end++) {
      if (end < tokens.length && attachesToPrevious(tokens[end])) continue;
      if (end > lineStart && end < tokens.length && attachesToNext(tokens[end - 1])) continue;

      const width = measureRangeWidth(lineStart, end);
      if (width <= maxContentWidth) {
        bestEnd = end;
        if (preferredBreaks.has(end) && end < tokens.length) {
          lastPreferred = end;
        }
      } else {
        break;
      }
    }

    if (bestEnd < tokens.length && lastPreferred > lineStart) {
      const preferredWidth = measureRangeWidth(lineStart, lastPreferred);
      if (preferredWidth >= maxContentWidth * 0.42) {
        bestEnd = lastPreferred;
      }
    }

    widestLine = Math.max(widestLine, measureRangeWidth(lineStart, bestEnd));
    ranges.push({ begin: lineStart, end: bestEnd });
    lineStart = bestEnd;
  }

  const contentWidth = Math.max(MIN_CONTENT_WIDTH, Math.ceil(widestLine + 24));

  return { ranges, contentWidth };
}

export function computeExportImageLayout(input: ExportImageLayoutInput): ExportImageLayout {
  const {
    tokens,
    segments,
    layoutMode,
    translation,
    translationHeading = '',
    maxContentWidth = DEFAULT_MAX_CONTENT_WIDTH,
    measureToken,
    measureLabel,
    measureTranslation,
  } = input;

  const tokenWidths = tokens.map((token) => measureToken(token));
  const separatorWidth = Math.ceil(measureLabel(' · '));
  const packed = packVisualLines(tokens, tokenWidths, segments, layoutMode, maxContentWidth);
  let contentWidth = packed.contentWidth;

  interface PreliminaryLineSegment {
    segment: VisibleExportSegment;
    x1: number;
    x2: number;
    spanWidth: number;
    level: number;
    isMultiToken: boolean;
    startsHere: boolean;
    endsHere: boolean;
  }

  const preliminaryLines = packed.ranges.map((range, lineIndex) => {
    const measuredTokens: MeasuredToken[] = [];
    const tokenPositionByIndex = new Map<number, MeasuredToken>();
    let x = 0;

    for (let index = range.begin; index < range.end; index++) {
      if (index > range.begin && hasSpaceBetween(tokens[index - 1], tokens[index])) {
        x += WORD_GAP;
      }
      const tokenEntry: MeasuredToken = {
        index,
        token: tokens[index],
        x,
        width: tokenWidths[index],
        colorType: resolveTokenColorType(index, segments),
      };
      measuredTokens.push(tokenEntry);
      tokenPositionByIndex.set(index, tokenEntry);
      x += tokenWidths[index];
    }

    const lineSegments: PreliminaryLineSegment[] = segments
      .filter((segment) => segment.end > range.begin && segment.begin < range.end)
      .map((segment) => {
        const clippedBegin = Math.max(segment.begin, range.begin);
        const clippedEnd = Math.min(segment.end, range.end);
        const firstToken = tokenPositionByIndex.get(clippedBegin);
        const lastToken = tokenPositionByIndex.get(clippedEnd - 1);
        const x1 = (firstToken?.x ?? 0) - 1;
        const x2 = (lastToken ? lastToken.x + lastToken.width : 0) + 1;

        return {
          segment,
          x1,
          x2,
          spanWidth: Math.max(0, x2 - x1),
          level: 1,
          isMultiToken: segment.end - segment.begin > 1,
          startsHere: segment.begin >= range.begin,
          endsHere: segment.end <= range.end,
        };
      });

    // Compute bottom-up nesting levels on this visual line.
    lineSegments.sort(
      (a, b) => a.segment.end - a.segment.begin - (b.segment.end - b.segment.begin),
    );
    for (const item of lineSegments) {
      let maxChildLevel = 0;
      for (const other of lineSegments) {
        if (other === item) continue;
        if (
          other.segment.begin >= item.segment.begin &&
          other.segment.end <= item.segment.end &&
          (other.segment.begin !== item.segment.begin || other.segment.end !== item.segment.end)
        ) {
          maxChildLevel = Math.max(maxChildLevel, other.level);
        }
      }
      item.level = maxChildLevel + 1;
    }

    return { range, lineIndex, measuredTokens, lineSegments };
  });

  // For segments spanning multiple lines, show the label pill on the widest fragment.
  const labelLineBySegmentId = new Map<number, number>();
  for (const segment of segments) {
    let bestLineIndex = -1;
    let bestSpan = -1;
    for (const line of preliminaryLines) {
      const match = line.lineSegments.find((entry) => entry.segment.id === segment.id);
      if (match && match.spanWidth > bestSpan) {
        bestSpan = match.spanWidth;
        bestLineIndex = line.lineIndex;
      }
    }
    if (bestLineIndex >= 0) labelLineBySegmentId.set(segment.id, bestLineIndex);
  }

  // Ensure contentWidth can accommodate every single pill without horizontal clipping.
  for (const line of preliminaryLines) {
    for (const entry of line.lineSegments) {
      if (labelLineBySegmentId.get(entry.segment.id) !== line.lineIndex) continue;
      const measured = measurePill(
        entry.segment.tags,
        entry.spanWidth,
        contentWidth,
        separatorWidth,
        measureLabel,
      );
      if (measured.width > contentWidth) contentWidth = measured.width;
    }
  }

  const lines: ExportVisualLineLayout[] = [];
  let cursorY = CARD_PADDING_TOP;

  for (const line of preliminaryLines) {
    const placedBounds: { left: number; right: number; top: number; bottom: number }[] = [];
    const childBottoms = new Map<number, number>();
    let maxBottom = TOKEN_BASELINE_OFFSET + 12;

    // Place inner pills first, then outer pills so brackets enclose inner pills cleanly.
    const ordered = [...line.lineSegments].sort((a, b) => a.level - b.level || a.x1 - b.x1);
    const finalizedSegments: ExportLineSegmentLayout[] = [];

    for (const entry of ordered) {
      const showPill = labelLineBySegmentId.get(entry.segment.id) === line.lineIndex;
      const idealTop = FIRST_LABEL_ROW_TOP + (entry.level - 1) * LEVEL_STEP;
      const minFromChildren = childBottoms.get(entry.segment.id) ?? 0;
      const baseTop = Math.max(idealTop, minFromChildren);

      let pillLayout: ExportPillLayout | null = null;
      let bracketY: number;

      if (showPill) {
        const pill = measurePill(
          entry.segment.tags,
          entry.spanWidth,
          contentWidth,
          separatorWidth,
          measureLabel,
        );
        const center = (entry.x1 + entry.x2) / 2;
        const left = Math.max(0, Math.min(center - pill.width / 2, contentWidth - pill.width));
        const bounds = {
          left,
          right: left + pill.width,
          top: baseTop,
          bottom: baseTop + pill.height,
        };

        let shifted = true;
        let iterations = 0;
        while (shifted && iterations < 40) {
          shifted = false;
          iterations++;
          for (const other of placedBounds) {
            const overlapX =
              bounds.left < other.right + PILL_GAP_X && bounds.right + PILL_GAP_X > other.left;
            const overlapY =
              bounds.top < other.bottom + PILL_GAP_Y && bounds.bottom + PILL_GAP_Y > other.top;
            if (overlapX && overlapY) {
              bounds.top = other.bottom + PILL_GAP_Y;
              bounds.bottom = bounds.top + pill.height;
              shifted = true;
            }
          }
        }

        placedBounds.push(bounds);
        pillLayout = {
          left: bounds.left,
          top: bounds.top,
          width: pill.width,
          height: pill.height,
          primaryType: entry.segment.tags[0].type,
          rows: pill.rows,
        };
        bracketY = bounds.top + pill.height / 2;
        maxBottom = Math.max(maxBottom, bounds.bottom);
      } else {
        bracketY = Math.max(baseTop + (PILL_ROW_HEIGHT + PILL_PAD_Y * 2) / 2, minFromChildren + 10);
        maxBottom = Math.max(maxBottom, bracketY + 10);
      }

      const itemBottom = pillLayout ? pillLayout.top + pillLayout.height + 8 : bracketY + 10;
      for (const ancestor of ordered) {
        if (ancestor === entry) continue;
        if (
          ancestor.segment.begin <= entry.segment.begin &&
          ancestor.segment.end >= entry.segment.end &&
          (ancestor.segment.begin !== entry.segment.begin ||
            ancestor.segment.end !== entry.segment.end)
        ) {
          childBottoms.set(
            ancestor.segment.id,
            Math.max(childBottoms.get(ancestor.segment.id) ?? 0, itemBottom),
          );
        }
      }

      finalizedSegments.push({
        id: entry.segment.id,
        begin: entry.segment.begin,
        end: entry.segment.end,
        x1: entry.x1,
        x2: entry.x2,
        level: entry.level,
        isMultiToken: entry.isMultiToken,
        startsHere: entry.startsHere,
        endsHere: entry.endsHere,
        primaryType: entry.segment.tags[0].type,
        bracketY,
        pill: pillLayout,
      });
    }

    const lineHeight = Math.ceil(maxBottom + 8);
    lines.push({
      begin: line.range.begin,
      end: line.range.end,
      y: cursorY,
      height: lineHeight,
      tokens: line.measuredTokens,
      segments: finalizedSegments,
    });
    cursorY += lineHeight + LINE_GAP;
  }

  if (lines.length > 0) cursorY -= LINE_GAP;

  let translationLayout: ExportTranslationLayout | null = null;
  const trimmedTranslation = translation?.trim();
  if (trimmedTranslation) {
    const wrappedLines = wrapText(trimmedTranslation, contentWidth, measureTranslation);
    if (wrappedLines.length > 0) {
      const dividerY = cursorY + 16;
      const headingY = dividerY + 24;
      const firstLineY = translationHeading ? headingY + 22 : dividerY + 28;
      translationLayout = {
        dividerY,
        headingY,
        heading: translationHeading,
        lines: wrappedLines,
        firstLineY,
        lineHeight: TRANSLATION_LINE_HEIGHT,
      };
      cursorY = firstLineY + (wrappedLines.length - 1) * TRANSLATION_LINE_HEIGHT + 12;
    }
  }

  const footerDividerY = cursorY + 18;
  const footerBaselineY = footerDividerY + 30;
  const totalHeight = Math.max(
    footerBaselineY + CARD_PADDING_BOTTOM,
    CARD_PADDING_TOP + FOOTER_HEIGHT + CARD_PADDING_BOTTOM,
  );

  return {
    width: Math.ceil(contentWidth + CARD_PADDING_X * 2),
    height: Math.ceil(totalHeight),
    contentX: CARD_PADDING_X,
    contentWidth: Math.ceil(contentWidth),
    tokenFontSize: TOKEN_FONT_SIZE,
    tokenBaselineOffset: TOKEN_BASELINE_OFFSET,
    labelFontSize: LABEL_FONT_SIZE,
    pillRowHeight: PILL_ROW_HEIGHT,
    pillPadX: PILL_PAD_X,
    pillPadY: PILL_PAD_Y,
    pillSeparatorWidth: separatorWidth,
    translationFontSize: TRANSLATION_FONT_SIZE,
    lines,
    translation: translationLayout,
    footer: {
      dividerY: footerDividerY,
      baselineY: footerBaselineY,
      brandName: EXPORT_BRAND_NAME,
      serviceUrl: EXPORT_SERVICE_URL,
    },
  };
}

export const DEFAULT_EXPORT_SCALE = 3;

/**
 * Clamps Retina export scale to stay safely within mobile Safari canvas limits.
 */
export function resolveSafeExportScale(
  width: number,
  height: number,
  preferredScale = DEFAULT_EXPORT_SCALE,
  maxSide = 6144,
  maxPixels = 16_000_000,
): number {
  if (width <= 0 || height <= 0) return 1;
  const sideScale = Math.min(maxSide / width, maxSide / height);
  const areaScale = Math.sqrt(maxPixels / (width * height));
  const bounded = Math.min(preferredScale, sideScale, areaScale);
  return Math.max(0.5, Math.floor(bounded * 100) / 100);
}

export function createExportImageFilename(
  sentence: readonly string[],
  now: Date = new Date(),
): string {
  const words = sentence
    .map((token) => token.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .slice(0, 5);
  const slug = words.join('-').slice(0, 40);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const datePart = `${year}${month}${day}`;
  return slug ? `syntax-analyzer-${slug}-${datePart}.png` : `syntax-analyzer-${datePart}.png`;
}
