import { Card, HStack, Separator, Skeleton, VStack } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';

import { useIsMounted } from '@/base';
import {
  DeleteButton,
  RedoButton,
  ResetButton,
  SaveButton,
  UndoButton,
} from '@/features/syntax-editor';

import TagDisplayControls from './tag-display-controls';

export function EditorActions({ id, isTapMode = false }: { id?: string; isTapMode?: boolean }) {
  const { t } = useTranslation();
  return (
    <HStack
      id={id}
      role="group"
      tabIndex={-1}
      aria-label={t('editor.taggingTools')}
      justify="start"
      minW={isTapMode ? 0 : undefined}
      gap={isTapMode ? 'var(--editor-action-gap, var(--chakra-spacing-2))' : undefined}
      flexWrap="wrap"
      p={isTapMode ? undefined : '4px'}
      m={isTapMode ? undefined : '-4px'}
      css={{
        '& button': {
          boxSize: isTapMode ? '44px' : 'clamp(40px, 2.5rem, 64px)',
          minW: 0,
          px: 0,
          _icon: { fontSize: 'inherit', boxSize: '1em' },
        },
      }}
    >
      <DeleteButton />
      <ResetButton />
      <UndoButton />
      <RedoButton />
      <SaveButton />
    </HStack>
  );
}

/**
 * atomWithStorage를 사용했을 때. Jotai는 초기값을 로컬 스토리지 값을 기준으로함
 * 예를들어 atomWithStorage('user', false) 상태의 초기값을 false로 명시했지만,
 * 로컬 스토리지에 'user' 키 값이 있다면, user 상태를 로컬 스토리지 값으로 변경시킴.
 * user 상태가 true로 변하는 과정에서 토글이 자동으로 스위치 되는 현상 발생함
 * 이처럼 토클이 자동으로 스위치되는 현상을 방지하기 위해 마운트 후에 컴포넌트 표시
 * */
export default function ControlPanel() {
  const isMounted = useIsMounted();

  return (
    <Skeleton
      h={isMounted ? undefined : 129}
      w="full"
      flexShrink={0}
      loading={!isMounted}
      borderRadius={6}
    >
      <Card.Root p="14px" variant="outline">
        <VStack align="stretch" gap={2}>
          <TagDisplayControls />
          <Separator />
          <EditorActions />
        </VStack>
      </Card.Root>
    </Skeleton>
  );
}
