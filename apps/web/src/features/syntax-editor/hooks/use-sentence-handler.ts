import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { type MouseEvent, type PointerEvent, useEffect, useRef, useState } from 'react';

import { clearSelection } from '@/base';
import {
  applySelectedTagAtom,
  CONSTITUENT_CLASSES,
  CONSTITUENT_DATA_ATTRS,
  deleteModeAtom,
  getTagLabelsAtRange,
  removeConstituent,
  selectedTagAtom,
  selectedTokenRangeAtom,
  taggingFeedbackAtom,
  updateSegmentHistoryAndIndexAtom,
  useSegmentMouseEvent,
} from '@/features/syntax-editor';

/** event.detail 속성은 마우스 클릭 횟수 (더블클릭시 2) */
const isDoubleClicked = (e: MouseEvent) => e.detail > 1;

const getTokenIndex = (target: EventTarget) => {
  const token = target instanceof Element && target.closest(`[${CONSTITUENT_DATA_ATTRS.INDEX}]`);
  return token ? Number(token.getAttribute(CONSTITUENT_DATA_ATTRS.INDEX)) : null;
};

// 실제 누른 단어를 경계로 삼아 브라우저 캐럿이 가리키는 인접 요소를 피한다.
const getTokenRange = (start: number | null, end: number | null) => {
  if (start === null || end === null) return null;
  return [Math.min(start, end), Math.max(start, end) + 1] as const;
};

export const useSentenceHandler = (isTapMode: boolean) => {
  const { onMouseOver, onMouseLeave } = useSegmentMouseEvent();
  const pointerStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const wasTap = useRef(false);
  const mouseStartIndex = useRef<number | null>(null);
  const [pointerRange, setPointerRange] = useState<ReturnType<typeof getTokenRange>>(null);

  const isDeleteMode = useAtomValue(deleteModeAtom);
  const selectedTag = useAtomValue(selectedTagAtom);

  const applySelectedTag = useSetAtom(applySelectedTagAtom);
  const [selectedRange, setSelectedRange] = useAtom(selectedTokenRangeAtom);
  const setTaggingFeedback = useSetAtom(taggingFeedbackAtom);

  const [segment, updateSegment] = useAtom(updateSegmentHistoryAndIndexAtom);
  const showDuplicateCursor =
    !isTapMode &&
    !!selectedTag &&
    !!segment &&
    !!pointerRange &&
    getTagLabelsAtRange(segment, ...pointerRange).includes(selectedTag.label);

  useEffect(() => {
    if (isTapMode) return;
    const endDrag = () => {
      mouseStartIndex.current = null;
    };
    const clearPointer = () => {
      endDrag();
      setPointerRange(null);
    };
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('blur', clearPointer);
    return () => {
      window.removeEventListener('mouseup', endDrag);
      window.removeEventListener('blur', clearPointer);
    };
  }, [isTapMode]);

  /** 문장 성분 추가 */
  const onMouseUp = (e: MouseEvent) => {
    if (isTapMode || !selectedTag || !segment || e.button !== 0) return;

    const index = getTokenIndex(e.target);
    setPointerRange(getTokenRange(index, index));
    const range = getTokenRange(mouseStartIndex.current, index);
    if (!range || isDoubleClicked(e)) return;
    applySelectedTag(...range, 'drag');
    clearSelection();
  };

  const onMouseMove = (e: MouseEvent) => {
    if (isTapMode || !selectedTag || !segment) return;
    const index = getTokenIndex(e.target);
    const range = getTokenRange((e.buttons & 1) !== 0 ? mouseStartIndex.current : index, index);
    setPointerRange((previous) =>
      previous?.[0] === range?.[0] && previous?.[1] === range?.[1] ? previous : range,
    );
  };

  /** 문장 요소 삭제 */
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (isTapMode && event.detail !== 0 && !wasTap.current) return;
    wasTap.current = false;
    const target = event.target as HTMLElement;
    if (isDeleteMode && segment) {
      const label = target.closest('.constituent-label');
      const constituent =
        label ?? (isTapMode ? null : target.closest(`.${CONSTITUENT_CLASSES.CONSTITUENT}`));
      if (!constituent) return;
      const id = Number(constituent.getAttribute(CONSTITUENT_DATA_ATTRS.ID));
      updateSegment(removeConstituent(segment, id));
    } else if (selectedTag && (isTapMode || event.detail === 0)) {
      const index = getTokenIndex(target);
      if (index === null) return;
      if (!isTapMode && selectedRange) {
        const start = selectedRange[0];
        const sentence = event.currentTarget;
        setSelectedRange(null);
        applySelectedTag(Math.min(start, index), Math.max(start, index) + 1, 'drag');
        // Adding a parent segment can remount the focused word.
        requestAnimationFrame(() => {
          sentence
            .querySelector<HTMLElement>(`[${CONSTITUENT_DATA_ATTRS.INDEX}="${index}"]`)
            ?.focus();
        });
        return;
      }
      setSelectedRange([selectedRange?.[0] ?? index, index]);
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    if (!isTapMode && selectedTag && e.button === 0) {
      setSelectedRange(null);
      mouseStartIndex.current = getTokenIndex(e.target);
      setTaggingFeedback(null);
    }
    /** 더블 클릭시 텍스트 전체 선택 방지 */
    if (isDoubleClicked(e)) e.preventDefault();
  };

  const onPointerDown = (event: PointerEvent) => {
    wasTap.current = false;
    pointerStart.current = event.isPrimary
      ? { id: event.pointerId, x: event.clientX, y: event.clientY }
      : null;
  };
  const onPointerMove = (event: PointerEvent) => {
    const start = pointerStart.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
      pointerStart.current = null;
    }
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = pointerStart.current;
    wasTap.current = Boolean(
      start &&
        start.id === event.pointerId &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 10,
    );
    pointerStart.current = null;
  };
  const onPointerCancel = () => {
    pointerStart.current = null;
    wasTap.current = false;
    mouseStartIndex.current = null;
    setPointerRange(null);
  };

  return {
    showDuplicateCursor,
    onClick,
    onMouseOver,
    onMouseLeave: () => {
      onMouseLeave();
      setPointerRange(null);
    },
    onMouseMove,
    onMouseUp,
    onMouseDown,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
  };
};
