import { Stack, type StackProps } from '@chakra-ui/react';
import type { PropsWithChildren } from 'react';

interface LoadingFadeProps extends StackProps {
  isLoading: boolean;
  type: 'content' | 'indicator';
}

export default function LoadingTransition({
  children,
  isLoading,
  type,
  ...stackProps
}: PropsWithChildren<LoadingFadeProps>) {
  const getStyleFunc = type === 'content' ? getContentFadeStyles : getLoadingFadeStyles;

  const props = { ...getStyleFunc(isLoading), ...stackProps };

  return <Stack {...props}>{children}</Stack>;
}

const TRANSFORM_DURATION = '0.7s';
const OPACITY_DURATION = '0.4s';

const getContentFadeStyles = (isLoading: boolean): StackProps => {
  return {
    h: isLoading ? 0 : undefined,
    transition: `transform ${TRANSFORM_DURATION}, opacity ${OPACITY_DURATION}`,
    opacity: isLoading ? 0 : 1,
    transform: isLoading ? 'translateX(-100%)' : 'translateX(0)',
    _motionReduce: { transition: 'none', transform: 'none' },
  };
};

const getLoadingFadeStyles = (isLoading: boolean): StackProps => {
  return {
    display: isLoading ? 'flex' : 'none',
    m: 'auto',
    opacity: isLoading ? 1 : 0,
    css: { '@starting-style': { opacity: 0 } },
    transition: `opacity ${OPACITY_DURATION}`,
    _motionReduce: { transition: 'none' },
  };
};
