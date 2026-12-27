import type { ConstituentType } from '../types/constituent.ts';
import {
  computeExportImageLayout,
  DEFAULT_EXPORT_SCALE,
  type ExportImageLayoutMode,
  type ExportImageTheme,
  resolveSafeExportScale,
  type VisibleExportSegment,
} from './export-image-layout.ts';

// Exact isometric cube path from apps/web/public/favicon-any.svg (48x48 viewBox).
const LOGO_SVG_PATH =
  'M21.8616 7.42247L6.94837 13.5933C6.11905 13.9365 6.12764 15.1147 6.96216 15.4454L21.9376 21.3841C23.2533 21.9059 24.7186 21.9059 26.0344 21.3841L41.01 15.4452C41.8443 15.1147 41.8533 13.9367 41.0236 13.5935L26.1108 7.42224C24.7503 6.85925 23.2219 6.85925 21.8614 7.42224M25.3147 24.6266V39.4622C25.3147 40.1677 26.0262 40.6511 26.6821 40.391L43.3693 33.9139C43.5554 33.8401 43.715 33.7121 43.8275 33.5465 43.94 33.3809 44.0001 33.1853 44.0001 32.9851V18.1496C44.0001 17.444 43.2886 16.9608 42.6327 17.2208L25.9455 23.698C25.7594 23.7718 25.5998 23.8998 25.4873 24.0654 25.3749 24.2311 25.3147 24.4266 25.3147 24.6268M21.4179 25.3922L16.4655 27.7834 15.9627 28.0265 5.5085 33.0356C4.84605 33.3553 4 32.8724 4 32.1362V18.2119C4 17.9456 4.13656 17.7156 4.3197 17.5427 4.39483 17.4679 4.48007 17.4039 4.57292 17.3528 4.82253 17.2029 5.17886 17.1628 5.48183 17.2827L21.3347 23.564C22.1405 23.8837 22.2038 25.0129 21.4179 25.3925';

const OPEN_BRACKET_EXTEND = 10;

interface CardPalette {
  bg: string;
  border: string;
  divider: string;
  sentence: string;
  translation: string;
  muted: string;
  logoFill: string;
  logoText: string;
  accentText: string;
  pillTintWeight: number;
  pillBorderAlpha: number;
  constituent: Record<ConstituentType, string>;
}

const CARD_PALETTES: Record<ExportImageTheme, CardPalette> = {
  dark: {
    bg: '#111111',
    border: '#363739',
    divider: '#2c2d31',
    sentence: '#d4d4d8',
    translation: '#f4f4f5',
    muted: '#a1a1aa',
    logoFill: '#58d0c5',
    logoText: '#f4f4f5',
    accentText: '#5eead4',
    pillTintWeight: 0.14,
    pillBorderAlpha: 0.32,
    constituent: {
      token: '#f87171',
      'token-group': '#60a5fa',
      phrase: '#c084fc',
      clause: '#2dd4bf',
    },
  },
  light: {
    bg: '#ffffff',
    border: '#e4e4e7',
    divider: '#e4e4e7',
    sentence: '#3f3f46',
    translation: '#18181b',
    muted: '#71717a',
    logoFill: '#0d9488',
    logoText: '#18181b',
    accentText: '#0f766e',
    pillTintWeight: 0.09,
    pillBorderAlpha: 0.25,
    constituent: {
      token: '#b91c1c',
      'token-group': '#2563eb',
      phrase: '#9333ea',
      clause: '#0f766e',
    },
  },
};

export interface RenderAnalysisImageOptions {
  tokens: readonly string[];
  segments: readonly VisibleExportSegment[];
  theme: ExportImageTheme;
  layoutMode: ExportImageLayoutMode;
  translation?: string;
  translationHeading?: string;
  preferredScale?: number;
}

export interface RenderedImageDimensions {
  width: number;
  height: number;
  cssWidth: number;
  cssHeight: number;
  scale: number;
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function hexToRgba(hex: string, alpha: number) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(foregroundHex: string, backgroundHex: string, weight: number) {
  const [r1, g1, b1] = parseHex(foregroundHex);
  const [r2, g2, b2] = parseHex(backgroundHex);
  const r = Math.round(r1 * weight + r2 * (1 - weight));
  const g = Math.round(g1 * weight + g2 * (1 - weight));
  const b = Math.round(b1 * weight + b2 * (1 - weight));
  return `rgb(${r}, ${g}, ${b})`;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function resolveDocumentFontFamily() {
  const fallback =
    '"Pretendard Variable", system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  if (typeof window === 'undefined') return fallback;
  const computed = getComputedStyle(document.documentElement).fontFamily;
  return computed && computed !== 'inherit' ? computed : fallback;
}

export async function waitForExportFonts() {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await document.fonts.ready;
  } catch {
    // Proceed with fallback fonts if FontFaceSet readiness rejects.
  }
}

export function renderAnalysisImageToCanvas(
  canvas: HTMLCanvasElement,
  options: RenderAnalysisImageOptions,
): RenderedImageDimensions {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  const palette = CARD_PALETTES[options.theme];
  const fontFamily = resolveDocumentFontFamily();
  const brandFontFamily =
    '"Pretendard Variable", system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  const tokenFont = `700 25px ${fontFamily}`;
  const labelFont = `600 12.5px ${fontFamily}`;
  const translationFont = `500 15.5px ${fontFamily}`;

  const layout = computeExportImageLayout({
    tokens: options.tokens,
    segments: options.segments,
    layoutMode: options.layoutMode,
    translation: options.translation,
    translationHeading: options.translationHeading,
    measureToken: (token) => {
      ctx.font = tokenFont;
      return ctx.measureText(token).width;
    },
    measureLabel: (text) => {
      ctx.font = labelFont;
      return ctx.measureText(text).width;
    },
    measureTranslation: (text) => {
      ctx.font = translationFont;
      return ctx.measureText(text).width;
    },
  });

  const scale = resolveSafeExportScale(
    layout.width,
    layout.height,
    options.preferredScale ?? DEFAULT_EXPORT_SCALE,
  );
  const pixelWidth = Math.ceil(layout.width * scale);
  const pixelHeight = Math.ceil(layout.height * scale);

  canvas.width = pixelWidth;
  canvas.height = pixelHeight;

  ctx.save();
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';

  // 1. Clean Study Card background and subtle border
  traceRoundedRect(ctx, 0, 0, layout.width, layout.height, 14);
  ctx.fillStyle = palette.bg;
  ctx.fill();

  traceRoundedRect(ctx, 0.5, 0.5, layout.width - 1, layout.height - 1, 14);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.stroke();

  const originX = layout.contentX;

  // 2. Render each visual line (brackets -> tokens -> label pills)
  for (const line of layout.lines) {
    const baseY = line.y;

    // 2a. Dashed brackets (outermost first, behind pills)
    const brackets = line.segments
      .filter((segment) => segment.isMultiToken)
      .sort((a, b) => b.level - a.level);

    for (const bracket of brackets) {
      const color = palette.constituent[bracket.primaryType];
      const topY = baseY + 11;
      const bottomY = Math.round(baseY + bracket.bracketY) + 0.5;
      const x1 = Math.round(originX + bracket.x1) + 0.5;
      const x2 = Math.round(originX + bracket.x2) + 0.5;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();

      if (bracket.startsHere) {
        ctx.moveTo(x1, topY);
        ctx.lineTo(x1, bottomY);
      } else {
        ctx.moveTo(x1 - OPEN_BRACKET_EXTEND, bottomY);
      }

      ctx.lineTo(bracket.endsHere ? x2 : x2 + OPEN_BRACKET_EXTEND, bottomY);

      if (bracket.endsHere) {
        ctx.moveTo(x2, topY);
        ctx.lineTo(x2, bottomY);
      }

      ctx.stroke();
      ctx.restore();
    }

    // 2b. Sentence tokens
    ctx.font = tokenFont;
    for (const token of line.tokens) {
      ctx.fillStyle = token.colorType ? palette.constituent[token.colorType] : palette.sentence;
      ctx.fillText(token.token, originX + token.x, baseY + layout.tokenBaselineOffset);
    }

    // 2c. Clean label pills (opaque tint fill masks dashed line passing behind)
    ctx.font = labelFont;
    for (const segment of line.segments) {
      if (!segment.pill) continue;
      const pill = segment.pill;
      const pillX = originX + pill.left;
      const pillY = baseY + pill.top;
      const primaryColor = palette.constituent[pill.primaryType];

      traceRoundedRect(ctx, pillX, pillY, pill.width, pill.height, 7);
      ctx.fillStyle = mixHex(primaryColor, palette.bg, palette.pillTintWeight);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(primaryColor, palette.pillBorderAlpha);
      ctx.lineWidth = 1;
      ctx.stroke();

      pill.rows.forEach((row, rowIndex) => {
        const rowTop = pillY + layout.pillPadY + rowIndex * layout.pillRowHeight;
        const textBaseline = rowTop + layout.pillRowHeight / 2 + 4.5;
        let textX = pillX + (pill.width - row.width) / 2;

        row.items.forEach((item, itemIndex) => {
          if (itemIndex > 0) {
            ctx.fillStyle = hexToRgba(palette.muted, 0.75);
            ctx.fillText(' · ', textX, textBaseline);
            textX += layout.pillSeparatorWidth;
          }
          ctx.fillStyle = palette.constituent[item.type];
          ctx.fillText(item.text, textX, textBaseline);
          textX += item.width;
        });
      });
    }
  }

  // 3. Optional translation section
  if (layout.translation) {
    const section = layout.translation;
    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(originX, Math.round(section.dividerY) + 0.5);
    ctx.lineTo(originX + layout.contentWidth, Math.round(section.dividerY) + 0.5);
    ctx.stroke();

    if (section.heading) {
      ctx.font = `600 12px ${fontFamily}`;
      ctx.fillStyle = palette.accentText;
      ctx.fillText(section.heading, originX, section.headingY);
    }

    ctx.font = translationFont;
    ctx.fillStyle = palette.translation;
    section.lines.forEach((lineText, index) => {
      ctx.fillText(lineText, originX, section.firstLineY + index * section.lineHeight);
    });
  }

  // 4. Footer with Syntax Analyzer logo and service URL
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(originX, Math.round(layout.footer.dividerY) + 0.5);
  ctx.lineTo(originX + layout.contentWidth, Math.round(layout.footer.dividerY) + 0.5);
  ctx.stroke();

  const iconSize = 18;
  ctx.save();
  ctx.translate(originX, layout.footer.baselineY - iconSize + 4);
  ctx.scale(iconSize / 48, iconSize / 48);
  if (typeof Path2D !== 'undefined') {
    ctx.fillStyle = palette.logoFill;
    ctx.fill(new Path2D(LOGO_SVG_PATH));
  }
  ctx.restore();

  ctx.font = `700 13.5px ${brandFontFamily}`;
  ctx.fillStyle = palette.logoText;
  ctx.fillText(layout.footer.brandName, originX + 25, layout.footer.baselineY);

  ctx.font = `500 12px ${brandFontFamily}`;
  ctx.fillStyle = palette.muted;
  const urlWidth = ctx.measureText(layout.footer.serviceUrl).width;
  if (urlWidth + 160 <= layout.contentWidth) {
    ctx.fillText(
      layout.footer.serviceUrl,
      originX + layout.contentWidth - urlWidth,
      layout.footer.baselineY,
    );
  }

  ctx.restore();

  return {
    width: pixelWidth,
    height: pixelHeight,
    cssWidth: layout.width,
    cssHeight: layout.height,
    scale,
  };
}

export async function renderAnalysisImageBlob(
  options: RenderAnalysisImageOptions,
): Promise<{ blob: Blob; dimensions: RenderedImageDimensions }> {
  await waitForExportFonts();
  const canvas = document.createElement('canvas');
  const dimensions = renderAnalysisImageToCanvas(canvas, options);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Failed to encode PNG image.'));
    }, 'image/png');
  });

  return { blob, dimensions };
}

export function canShareImageFile(filename = 'syntax-analyzer.png'): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }

  try {
    const probe = new File([new Uint8Array(1)], filename, { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export function downloadImageBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareImageBlob(
  blob: Blob,
  filename: string,
  title: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareImageFile(filename)) return 'unsupported';
  const file = new File([blob], filename, { type: 'image/png' });
  try {
    await navigator.share({ files: [file], title });
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    throw error;
  }
}
