import { Box, type BoxProps, Image } from '@chakra-ui/react';
import { useState } from 'react';

export interface LazyImageProps extends BoxProps {
  src: string;
  alt: string;
  errorMessage: string;
}

export default function LazyImage({ src, alt, errorMessage, ...boxProps }: LazyImageProps) {
  const [errorSrc, setErrorSrc] = useState<string>();

  return (
    <Box
      w="full"
      minW={0}
      maxW={540}
      aspectRatio={3 / 2}
      borderRadius="lg"
      borderWidth="1px"
      overflow="hidden"
      position="relative"
      {...boxProps}
    >
      {errorSrc === src ? (
        <Box p={3} minH="full" display="grid" placeItems="center" bg="bg.subtle" color="fg.muted">
          {errorMessage}
        </Box>
      ) : (
        <Image
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          objectFit="contain"
          position="absolute"
          inset={0}
          w="full"
          h="full"
          bg="gray.950"
          p={{ base: 2, md: 4 }}
          onError={() => setErrorSrc(src)}
        />
      )}
    </Box>
  );
}
