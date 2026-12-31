import { atom } from 'jotai';
import { atomWithReset, atomWithStorage, RESET } from 'jotai/utils';
import type { SetStateAction } from 'react';

import type { NumberTuple } from '@/base';
import { type ConstituentWithoutId, hasAddedTagAtom } from '@/features/syntax-editor';
import { DEFAULT_TAG_INFO_MODE } from '@/features/syntax-editor/constants';

import { taggingFeedbackAtom } from './analysis-store';

export const selectedTagAtom = atomWithReset<ConstituentWithoutId | null>(null);
export const deleteModeAtom = atomWithReset(false);
const tokenRangeAtom = atom<NumberTuple | null>(null);
export const selectedTokenRangeAtom = atom(
  (get) => get(tokenRangeAtom),
  (get, set, update: SetStateAction<NumberTuple | null> | typeof RESET) => {
    const previous = get(tokenRangeAtom);
    const next = update === RESET ? null : typeof update === 'function' ? update(previous) : update;
    if (previous?.[0] === next?.[0] && previous?.[1] === next?.[1]) return;
    set(tokenRangeAtom, next);
    if (get(taggingFeedbackAtom)?.interaction === 'tap') set(taggingFeedbackAtom, null);
  },
);

/** 로컬 스토리지에서 키 값을 먼저 찾고 없다면 두번째 인자에 명시한 초기값으로 설정 */
export const tagInfoModeAtom = atomWithStorage('tagInfoMode', DEFAULT_TAG_INFO_MODE);
export const showFullTagNamesAtom = atomWithStorage('showFullTagNames', true, undefined, {
  getOnInit: true,
});
export const pointerInstructionsDismissedAtom = atomWithStorage(
  'pointerInstructionsDismissed',
  false,
  undefined,
  { getOnInit: true },
);
export const tapInstructionsDismissedAtom = atomWithStorage(
  'tapInstructionsDismissed',
  false,
  undefined,
  { getOnInit: true },
);

export const resetControlPanelAtom = atom(null, (_get, set) => {
  set(selectedTagAtom, RESET);
  set(deleteModeAtom, RESET);
  set(selectedTokenRangeAtom, RESET);
  set(taggingFeedbackAtom, null);
});

export const isDisableDeleteButtonAtom = atom((get) => !get(hasAddedTagAtom));

export const toggleDeleteModeActionAtom = atom(
  (get) => get(deleteModeAtom),
  (get, set) => {
    const current = get(deleteModeAtom);
    set(deleteModeAtom, !current);
    set(selectedTagAtom, null);
    set(selectedTokenRangeAtom, RESET);
  },
);

export const selectedTagActionAtom = atom(
  (get) => get(selectedTagAtom),
  (get, set, constituent: ConstituentWithoutId | null, { preserveRange = false } = {}) => {
    const isDeleteMode = get(deleteModeAtom);
    if (isDeleteMode) set(deleteModeAtom, false);
    set(selectedTagAtom, constituent);
    if (!preserveRange) set(selectedTokenRangeAtom, RESET);
  },
);
