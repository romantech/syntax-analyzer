import { Container, type ContainerProps, VStack } from '@chakra-ui/react';
import type { PropsWithChildren } from 'react';

import { Header } from './header';

export function AppLayout({ children, fitViewport }: PropsWithChildren<{ fitViewport?: boolean }>) {
  return (
    <VStack
      minH="100vh"
      h={fitViewport ? '100vh' : undefined}
      css={{
        '@supports (height: 100dvh)': {
          minH: '100dvh',
          h: fitViewport ? '100dvh' : undefined,
        },
      }}
      gap={0}
    >
      <Header />
      {children}
    </VStack>
  );
}

export function Layout(props: ContainerProps) {
  return <Container as="main" maxW="8xl" flexGrow={1} {...props} />;
}
