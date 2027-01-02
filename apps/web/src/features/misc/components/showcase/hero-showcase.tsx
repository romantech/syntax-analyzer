import { Box, Button, Heading, Stack, type StackProps, Text } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { getActiveLanguage } from '@/i18n';
import { localizePath } from '@/i18n/languages';
import { SITE_URLS } from '@/routes/paths';
import ScrollDownButton from './scroll-down-button';

interface TitleSectionProps extends StackProps {
  nextId?: string;
}

export default function HeroShowcase({ nextId, ...stackProps }: TitleSectionProps) {
  const { t, i18n } = useTranslation();
  return (
    <Stack as="section" justify="center" scrollSnapAlign="start" {...stackProps}>
      <Stack w="full" maxW="988px" mx="auto" align="start" gap={{ base: 3, md: 4 }}>
        <Heading as="h1" maxW="full" display="flex" flexDirection="column" gap={2}>
          <Box
            as="span"
            fontSize={{ base: 'xl', lg: '3xl' }}
            lineHeight={1.2}
            fontWeight="bold"
            textStyle="showcaseGradient"
            css={{
              w: 'fit-content',
              '&:lang(ko)': { wordBreak: 'keep-all' },
              '--showcase-stop': '90%',
            }}
          >
            {t('home.heroLead')}
          </Box>{' '}
          <Box
            as="span"
            lang="en"
            fontFamily="brand"
            fontSize="min(14vw, clamp(2.25rem, 9.6vw, 4.5rem))"
            lineHeight={{ base: 1.2, sm: 1 }}
            textTransform="uppercase"
            whiteSpace="pre-line"
            fontWeight="extrabold"
          >
            {'Syntax\nAnalyzer'}
          </Box>
        </Heading>
        <Text
          w="full"
          maxW="32em"
          overflowWrap="anywhere"
          textWrap="pretty"
          css={{ '&:lang(ko)': { wordBreak: 'keep-all' } }}
          fontWeight={500}
          fontSize={{ base: '1.0625rem', lg: 'xl' }}
          lineHeight="base"
        >
          {t('home.heroDescription')}
        </Text>
        <Button
          asChild
          variant="solid"
          size="lg"
          colorPalette="teal"
          mt={{ base: 1, md: 2 }}
          h="auto"
          minH={12}
          maxW="full"
          whiteSpace="normal"
          py={3}
          _light={{ bg: 'teal.700', _hover: { bg: 'teal.800' } }}
          _motionReduce={{ transition: 'none' }}
        >
          <NavLink to={localizePath(SITE_URLS.ANALYZER.ROOT, getActiveLanguage(i18n))}>
            {t('home.analyzerLink')}
          </NavLink>
        </Button>
      </Stack>
      <ScrollDownButton nextId={nextId} />
    </Stack>
  );
}
