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

export const useSentenceHandler = (isTapMode: boolean) => {
  const { onMouseOver, onMouseLeave } = useSegmentMouseEvent();
  const pointerStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const wasTap = useRef(false);
  const mouseStartIndex = useRef<number | null>(null);
  const [isDuplicateDrag, setDuplicateDrag] = useState(false);

  const isDeleteMode = useAtomValue(deleteModeAtom);
  const selectedTag = useAtomValue(selectedTagAtom);

  const applySelectedTag = useSetAtom(applySelectedTagAtom);
  const setSelectedRange = useSetAtom(selectedTokenRangeAtom);
  const setTaggingFeedback = useSetAtom(taggingFeedbackAtom);

  const [segment, updateSegment] = useAtom(updateSegmentHistoryAndIndexAtom);

  useEffect(() => {
    if (isTapMode) return;
    const endDrag = () => {
      mouseStartIndex.current = null;
      setDuplicateDrag(false);
    };
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('blur', endDrag);
    return () => {
      window.removeEventListener('mouseup', endDrag);
      window.removeEventListener('blur', endDrag);
    };
  }, [isTapMode]);

  // 실제 누른 단어를 경계로 삼아 브라우저 캐럿이 가리키는 인접 요소를 피한다.
  const getMouseRange = (target: EventTarget) => {
    const start = mouseStartIndex.current;
    const end = getTokenIndex(target);
    if (start === null || end === null) return null;
    return [Math.min(start, end), Math.max(start, end) + 1] as const;
  };

  /** 문장 성분 추가 */
  const onMouseUp = (e: MouseEvent) => {
    if (isTapMode || !selectedTag || !segment || isDoubleClicked(e) || e.button !== 0) return;

    const range = getMouseRange(e.target);
    if (!range) return;
    applySelectedTag(...range);
    clearSelection();
  };

  const onMouseMove = (e: MouseEvent) => {
    if (isTapMode || !selectedTag || !segment || (e.buttons & 1) === 0) return;
    const range = getMouseRange(e.target);
    setDuplicateDrag(!!range && getTagLabelsAtRange(segment, ...range).includes(selectedTag.label));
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
    } else if (isTapMode && selectedTag) {
      const index = getTokenIndex(target);
      if (index === null) return;
      setSelectedRange((previous) => [previous?.[0] ?? index, index]);
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    if (!isTapMode && selectedTag && e.button === 0) {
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
    setDuplicateDrag(false);
  };

  return {
    isDuplicateDrag: !isTapMode && !!selectedTag && isDuplicateDrag,
    onClick,
    onMouseOver,
    onMouseLeave: () => {
      onMouseLeave();
      setDuplicateDrag(false);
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
