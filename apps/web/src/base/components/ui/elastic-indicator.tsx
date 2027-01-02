import { Box } from '@chakra-ui/react';
import { useLayoutEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '@/base/hooks';

const DURATION = 250;
const STEPS = 20;
const TARGET = '[data-indicator-value]';

function px(value: number) {
  return `${Math.round(value * 100) / 100}px`;
}

function cubicBezier(x1: number, y1: number, x2: number, y2: number, t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  let u = t;
  for (let i = 0; i < 6; i++) {
    const x = ((ax * u + bx) * u + cx) * u - t;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(x) < 1e-5 || Math.abs(dx) < 1e-5) break;
    u = Math.min(1, Math.max(0, u - x / dx));
  }
  return ((ay * u + by) * u + cy) * u;
}

const leadingProgress = (t: number) => cubicBezier(0.2, 0.7, 0.35, 1, t);
const trailingProgress = (t: number) => cubicBezier(0.26, 0.48, 0.4, 1, t);

interface ElasticIndicatorProps {
  value: string | null;
  underline?: boolean;
}

export function ElasticIndicator({ value, underline = false }: ElasticIndicatorProps) {
  const indicatorRef = useRef<HTMLDivElement>(null);
  const previousValue = useRef<string | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useLayoutEffect(() => {
    const indicator = indicatorRef.current;
    const track = indicator?.parentElement;
    if (!indicator || !track) return;

    const targets = Array.from(track.querySelectorAll<HTMLElement>(TARGET));
    const target = targets.find((element) => element.dataset.indicatorValue === value);
    const previous = targets.find(
      (element) => element.dataset.indicatorValue === previousValue.current,
    );
    previousValue.current = value;

    const update = (animate = false) => {
      const rect = target?.getBoundingClientRect();
      const animations = indicator.getAnimations();
      if (!rect?.width) {
        indicator.style.visibility = 'hidden';
        for (const animation of animations) animation.cancel();
        return;
      }

      const bounds = track.getBoundingClientRect();
      const measure = (box: DOMRect, isIndicator = false) => ({
        left: box.left - bounds.left,
        right: box.right - bounds.left,
        top: (underline && !isIndicator ? box.bottom : box.top) - bounds.top,
        width: box.width,
        height: underline ? 2 : box.height,
      });
      const end = measure(rect);
      const nextStyle = {
        left: px(end.left),
        top: px(end.top),
        width: px(end.width),
        height: px(end.height),
      };
      if (
        indicator.style.visibility === 'visible' &&
        Object.entries(nextStyle).every(
          ([key, val]) => indicator.style.getPropertyValue(key) === val,
        )
      ) {
        if (reducedMotion) {
          for (const animation of animations) animation.cancel();
        }
        return;
      }

      const current =
        indicator.style.visibility === 'visible' ? indicator.getBoundingClientRect() : null;
      const from = current ?? previous?.getBoundingClientRect();
      for (const animation of animations) animation.cancel();
      Object.assign(indicator.style, nextStyle, { visibility: 'visible' });
      if (!animate || reducedMotion || !from?.width || previous === target) return;

      const start = measure(from, !!current);
      // The edge facing the destination moves ahead, then the trailing edge catches up.
      const movesRight = rect.left + rect.right > from.left + from.right;
      const keyframes: Keyframe[] = [];
      for (let i = 0; i <= STEPS; i++) {
        const t = i / STEPS;
        const leftEase = movesRight ? trailingProgress(t) : leadingProgress(t);
        const rightEase = movesRight ? leadingProgress(t) : trailingProgress(t);
        const left = start.left + (end.left - start.left) * leftEase;
        const right = start.right + (end.right - start.right) * rightEase;
        const top = start.top + (end.top - start.top) * leftEase;
        const height = start.height + (end.height - start.height) * leftEase;
        const dx = left - end.left;
        const dy = top - end.top;
        const sx = Math.max(0.01, (right - left) / end.width);
        const sy = Math.max(0.01, height / end.height);
        keyframes.push({
          offset: t,
          transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
        });
      }
      indicator.animate(keyframes, { duration: DURATION, easing: 'linear' });
    };

    update(true);
    const observer = new ResizeObserver(() => update());
    observer.observe(track);
    for (const item of targets) observer.observe(item);
    return () => observer.disconnect();
  }, [value, underline, reducedMotion]);

  return (
    <Box
      ref={indicatorRef}
      aria-hidden
      position="absolute"
      visibility="hidden"
      pointerEvents="none"
      transformOrigin="0 0"
      zIndex={underline ? 0 : -1}
      bg={underline ? 'teal.accent' : 'gray.muted'}
      borderRadius={underline ? undefined : 'xl'}
    />
  );
}
