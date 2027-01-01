import { Flex, type FlexProps, Heading, Link, Stack, Text } from '@chakra-ui/react';
import { NavLink, useLocation } from 'react-router';

import { LazyImage, type LazyImageProps } from '@/base';
import { getLanguageFromPathname, localizePath } from '@/i18n/languages';
import ScrollDownButton from './scroll-down-button';

export interface ShowcaseTemplateProps extends FlexProps {
  imageProps: LazyImageProps;
  title: string;
  description: string;
  linkLabel: string;
  linkUrl: string;
  imageFirst?: boolean;
  onScrollDown?: () => void;
}

export const ShowcaseTemplate = ({
  imageProps,
  title,
  description,
  linkLabel,
  linkUrl,
  onScrollDown,
  imageFirst = true,
  ...flexProps
}: ShowcaseTemplateProps) => {
  const { pathname } = useLocation();
  const localizedLinkUrl = localizePath(linkUrl, getLanguageFromPathname(pathname));

  return (
    <Flex
      as="section"
      direction="column"
      align="center"
      justify="center"
      scrollSnapAlign="start"
      {...flexProps}
    >
      <Stack
        w="full"
        direction={{ base: 'column', lg: imageFirst ? 'row-reverse' : 'row' }}
        justify="center"
        align={{ base: 'center', lg: 'start' }}
        gap={{ base: 4, lg: 12 }}
      >
        <Stack w="full" maxW={{ base: 540, lg: 400 }} gap={{ base: 3, lg: 8 }}>
          <Heading
            as="h2"
            fontSize={{ base: '1.75rem', lg: '4xl' }}
            lineHeight={{ base: 1.33, md: 1.2 }}
            textStyle="showcaseGradient"
            whiteSpace="pre-line"
          >
            {title}
          </Heading>
          <Stack gap={4}>
            <Text
              fontSize={{ base: '1.0625rem', lg: 'xl' }}
              lineHeight={{ base: '1.6875rem', lg: 'base' }}
            >
              {description}
            </Text>
            <Link
              asChild
              colorPalette="teal"
              fontWeight="medium"
              _hover={{ color: 'teal.800', textDecoration: 'none' }}
              _dark={{ _hover: { color: 'teal.200' } }}
              w="fit-content"
              display="inline-flex"
              alignItems="center"
              minH={{ base: '44px', lg: 'auto' }}
            >
              <NavLink to={localizedLinkUrl}>{linkLabel}</NavLink>
            </Link>
          </Stack>
        </Stack>
        <LazyImage {...imageProps} maxW={540} />
      </Stack>
      <ScrollDownButton onClick={onScrollDown} hidden={!onScrollDown} />
    </Flex>
  );
};
