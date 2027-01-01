import { Box, Flex, type FlexProps, Heading, HStack, Link, Stack, Text } from '@chakra-ui/react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';

import { changeLanguage, getActiveLanguage } from '@/i18n';
import { ALL_LANGUAGES, LANGUAGES, localizePath } from '@/i18n/languages';
import ScrollDownButton from './scroll-down-button';

interface FaqShowcaseProps extends FlexProps {
  onScrollDown?: () => void;
}

export default function FaqShowcase({ onScrollDown, ...flexProps }: FaqShowcaseProps) {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const activeLanguage = getActiveLanguage(i18n);
  const faqItems = [
    { question: t('home.faqQ1'), answer: t('home.faqA1') },
    { question: t('home.faqQ2'), answer: t('home.faqA2') },
    { question: t('home.faqQ3'), answer: t('home.faqA3') },
    { question: t('home.faqQ4'), answer: t('home.faqA4') },
  ];

  return (
    <Flex
      as="section"
      aria-labelledby="home-faq-heading"
      direction="column"
      align="center"
      justify="center"
      scrollSnapAlign="start"
      {...flexProps}
    >
      <Stack w="full" maxW="3xl" gap={{ base: 5, lg: 8 }}>
        <Heading
          as="h2"
          id="home-faq-heading"
          fontSize={{ base: '1.75rem', lg: '4xl' }}
          lineHeight={{ base: 1.33, md: 1.2 }}
          textStyle="showcaseGradient"
          w="fit-content"
        >
          {t('home.faqHeading')}
        </Heading>
        <Stack gap={0} borderTopWidth={1} borderColor="border">
          {faqItems.map(({ question, answer }) => (
            <Box
              key={question}
              asChild
              borderBottomWidth={1}
              borderColor="border"
              css={{
                '& > summary': {
                  listStyle: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--chakra-spacing-4)',
                  paddingBlock: 'var(--chakra-spacing-4)',
                  fontWeight: 'var(--chakra-font-weights-semibold)',
                },
                '& > summary::-webkit-details-marker': { display: 'none' },
                '& > summary svg': {
                  flexShrink: 0,
                  transition: 'transform 0.2s ease',
                },
                '&[open] > summary svg': {
                  transform: 'rotate(180deg)',
                },
              }}
            >
              <details name="home-faq">
                <Box as="summary" fontSize={{ base: 'md', lg: 'lg' }} lineHeight="base">
                  <span>{question}</span>
                  <ChevronDown size={18} aria-hidden />
                </Box>
                <Text
                  pb={4}
                  color="fg.muted"
                  fontSize={{ base: 'sm', lg: 'md' }}
                  lineHeight={{ base: '1.6', lg: 'tall' }}
                >
                  {answer}
                </Text>
              </details>
            </Box>
          ))}
        </Stack>
        <Box as="nav" aria-label={t('nav.languages')}>
          <HStack as="ul" listStyleType="none" p={0} m={0} gap={4} flexWrap="wrap">
            {ALL_LANGUAGES.map((code) => {
              const isCurrent = activeLanguage === code;
              const targetPath = localizePath('/', code);
              return (
                <Box as="li" key={code}>
                  <Link
                    asChild
                    color={isCurrent ? 'fg' : 'fg.muted'}
                    fontWeight={isCurrent ? 'semibold' : 'normal'}
                    fontSize="sm"
                    _hover={{ color: 'fg', textDecoration: 'underline' }}
                  >
                    <NavLink
                      to={targetPath}
                      state={{ persistLanguage: true }}
                      lang={code}
                      hrefLang={code}
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={targetPath === pathname ? () => changeLanguage(code) : undefined}
                    >
                      {LANGUAGES[code]}
                    </NavLink>
                  </Link>
                </Box>
              );
            })}
          </HStack>
        </Box>
      </Stack>
      <ScrollDownButton onClick={onScrollDown} hidden={!onScrollDown} />
    </Flex>
  );
}
