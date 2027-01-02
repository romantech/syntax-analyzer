import { AspectRatio, type AspectRatioProps, Box, Image } from '@chakra-ui/react';
import { useState } from 'react';

export interface LazyImageProps extends AspectRatioProps {
  src: string;
  placeholderSrc: string;
  alt: string;
}

export default function LazyImage({
  src,
  alt,
  maxW = 540,
  placeholderSrc,
  ...aspectRatioProps
}: LazyImageProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [errorSrc, setErrorSrc] = useState<string | null>(null);
  const isLoaded = loadedSrc === src;
  const hasError = errorSrc === src;

  return (
    <AspectRatio
      position="relative"
      borderRadius="lg"
      overflow="hidden"
      bg="bg.muted"
      ratio={4 / 3}
      w="full"
      maxW={maxW}
      {...aspectRatioProps}
    >
      <Box position="relative" w="full" h="full">
        <Image
          position="absolute"
          inset={0}
          w="full"
          h="full"
          objectFit="cover"
          src={placeholderSrc}
          alt={hasError ? alt : ''}
          aria-hidden={!hasError || undefined}
        />
        {!hasError && (
          <Image
            ref={(img) => {
              if (img?.complete && img.naturalWidth > 0 && loadedSrc !== src) {
                setLoadedSrc(src);
              }
            }}
            position="absolute"
            inset={0}
            w="full"
            h="full"
            objectFit="cover"
            onLoad={() => setLoadedSrc(src)}
            onError={() => setErrorSrc(src)}
            src={src}
            alt={alt}
            opacity={isLoaded ? 1 : 0}
            transition="opacity 0.7s ease-in-out"
            _motionReduce={{ transition: 'none' }}
            loading="lazy"
          />
        )}
      </Box>
    </AspectRatio>
  );
}
