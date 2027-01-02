import { Box, Flex, type FlexProps, Heading, Link, Stack, Text } from '@chakra-ui/react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';

import { LazyImage } from '@/base';
import { DEFAULT_LANGUAGE, getLanguageFromPathname, localizePath } from '@/i18n/languages';
import ScrollDownButton from './scroll-down-button';

export interface ShowcaseTemplateProps extends FlexProps {
  image: 'analysis' | 'editor' | 'generator';
  imageAlt: string;
  example: string;
  title: string;
  description: string;
  linkLabel: string;
  linkUrl: string;
  imageFirst?: boolean;
  nextId?: string;
}

export const ShowcaseTemplate = ({
  image,
  imageAlt,
  example,
  title,
  description,
  linkLabel,
  linkUrl,
  nextId,
  imageFirst = true,
  ...flexProps
}: ShowcaseTemplateProps) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const language = getLanguageFromPathname(pathname) ?? DEFAULT_LANGUAGE;
  const localizedLinkUrl = localizePath(linkUrl, language);
  const filename = `${image}-${language}.webp`;
  const src = new URL(`../../../../assets/showcase/${filename}`, import.meta.url).href;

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
        align="center"
        gap={{ base: 4, lg: 12 }}
      >
        <Stack w="full" minW={0} maxW={{ base: 540, lg: 400 }} gap={{ base: 3, lg: 5 }}>
          <Heading
            as="h2"
            id={`${flexProps.id}-heading`}
            tabIndex={-1}
            w="fit-content"
            maxW="full"
            css={{ '--showcase-stop': '95%' }}
            overflowWrap="anywhere"
            fontSize={{ base: '1.75rem', lg: '4xl' }}
            lineHeight={{ base: 1.33, md: 1.2 }}
            textStyle="showcaseGradient"
            whiteSpace="pre-line"
          >
            {title}
          </Heading>
          <Stack gap={4}>
            <Text
              css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
              overflowWrap="anywhere"
              fontSize={{ base: '1.0625rem', lg: 'xl' }}
              lineHeight={{ base: '1.6875rem', lg: 'base' }}
            >
              {description}
            </Text>
            <Link
              asChild
              colorPalette="teal"
              fontWeight="semibold"
              color="teal.fg"
              maxW="full"
              _hover={{ color: 'teal.800', textDecoration: 'none' }}
              _dark={{ _hover: { color: 'teal.200' } }}
              w="fit-content"
              display="inline-flex"
              alignItems="center"
              minH="44px"
              _motionReduce={{ transition: 'none' }}
            >
              <NavLink to={localizedLinkUrl}>
                {linkLabel} <ArrowRight size={18} aria-hidden />
              </NavLink>
            </Link>
          </Stack>
        </Stack>
        <Box as="figure" w="full" maxW={540} minW={0}>
          <LazyImage
            src={src}
            alt={imageAlt}
            errorMessage={t('home.previewUnavailable')}
            aspectRatio={image === 'generator' ? 1.4 : 2}
          />
          <Text
            as="figcaption"
            mt={3}
            color="fg.muted"
            fontSize="md"
            overflowWrap="anywhere"
            css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
          >
            {example}
          </Text>
        </Box>
      </Stack>
      <ScrollDownButton nextId={nextId} />
    </Flex>
  );
};
