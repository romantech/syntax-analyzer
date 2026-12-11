import { Box } from '@chakra-ui/react';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '@/base/hooks';

const DURATION = 250;
const LEADING_EDGE = 'cubic-bezier(0.2, 0.7, 0.35, 1)';
const TRAILING_EDGE = 'cubic-bezier(0.26, 0.48, 0.4, 1)';
const TARGET = '[data-indicator-value]';

function px(value: number) {
  return `${Math.round(value * 100) / 100}px`;
}

interface ElasticIndicatorProps {
  value: string | null;
  underline?: boolean;
  previousValueRef?: RefObject<string | null>;
}

export function ElasticIndicator({
  value,
  underline = false,
  previousValueRef,
}: ElasticIndicatorProps) {
  const indicatorRef = useRef<HTMLDivElement>(null);
  const localPreviousValue = useRef<string | null>(null);
  const previousValue = previousValueRef ?? localPreviousValue;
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
      const position = (box: DOMRect, isIndicator = false) => ({
        left: px(box.left - bounds.left),
        right: px(bounds.right - box.right),
        top: px((underline && !isIndicator ? box.bottom : box.top) - bounds.top),
        height: px(underline ? 2 : box.height),
      });
      const next = position(rect);
      if (
        indicator.style.visibility === 'visible' &&
        Object.entries(next).every(
          ([key, value]) => indicator.style.getPropertyValue(key) === value,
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
      Object.assign(indicator.style, next, { visibility: 'visible' });
      if (!animate || reducedMotion || !from?.width || previous === target) return;

      const { right: startRight, ...start } = position(from, !!current);
      const { right: endRight, ...end } = next;
      // The edge facing the destination moves ahead, then the trailing edge catches up.
      const movesRight = rect.left + rect.right > from.left + from.right;
      indicator.animate([start, end], {
        duration: DURATION,
        easing: movesRight ? TRAILING_EDGE : LEADING_EDGE,
      });
      indicator.animate([{ right: startRight }, { right: endRight }], {
        duration: DURATION,
        easing: movesRight ? LEADING_EDGE : TRAILING_EDGE,
      });
    };

    update(true);
    const observer = new ResizeObserver(() => update());
    observer.observe(track);
    for (const item of targets) observer.observe(item);
    return () => observer.disconnect();
  }, [value, underline, previousValue, reducedMotion]);

  return (
    <Box
      ref={indicatorRef}
      aria-hidden
      position="absolute"
      visibility="hidden"
      pointerEvents="none"
      zIndex={underline ? 0 : -1}
      bg={underline ? 'teal.accent' : 'gray.muted'}
      borderRadius={underline ? undefined : 'xl'}
    />
  );
}
