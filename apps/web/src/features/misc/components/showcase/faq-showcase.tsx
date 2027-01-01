import {
  Accordion,
  Box,
  Flex,
  type FlexProps,
  Heading,
  HStack,
  Link,
  Stack,
  Text,
} from '@chakra-ui/react';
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
    { id: 'faq-1', question: t('home.faqQ1'), answer: t('home.faqA1') },
    { id: 'faq-2', question: t('home.faqQ2'), answer: t('home.faqA2') },
    { id: 'faq-3', question: t('home.faqQ3'), answer: t('home.faqA3') },
    { id: 'faq-4', question: t('home.faqQ4'), answer: t('home.faqA4') },
  ];

  return (
    <Flex
      as="section"
      aria-labelledby="home-faq-heading"
      direction="column"
      align="center"
      justify="flex-start"
      scrollSnapAlign="start"
      {...flexProps}
    >
      <Stack
        w="full"
        maxW="3xl"
        gap={{ base: 5, lg: 7 }}
        pt={{ base: 6, lg: 'min(15vh, 136px)' }}
        pb={{ base: 6, lg: 12 }}
      >
        <Heading
          as="h2"
          id="home-faq-heading"
          fontSize={{ base: '1.75rem', lg: '4xl' }}
          lineHeight={{ base: 1.33, md: 1.2 }}
          textStyle="showcaseGradient"
          w="full"
          maxW={{ base: 540, lg: 400 }}
          wordBreak="keep-all"
        >
          {t('home.faqHeading')}
        </Heading>

        <Accordion.Root
          collapsible
          variant="plain"
          bg="color-mix(in srgb, var(--chakra-colors-bg) 88%, transparent)"
          _dark={{
            bg: 'color-mix(in srgb, var(--chakra-colors-bg-panel) 84%, transparent)',
          }}
          backdropFilter="blur(8px)"
          borderWidth="1px"
          borderColor="border"
          borderRadius="xl"
          overflow="hidden"
        >
          {faqItems.map(({ id, question, answer }) => (
            <Accordion.Item
              key={id}
              value={id}
              borderBottomWidth="1px"
              borderColor="border"
              _last={{ borderBottomWidth: 0 }}
              transitionProperty="background-color"
              transitionDuration="180ms"
              transitionTimingFunction="ease"
              _open={{
                bg: 'color-mix(in srgb, var(--chakra-colors-teal-accent) 6%, transparent)',
              }}
              _motionReduce={{ transition: 'none' }}
            >
              <Accordion.ItemTrigger
                px={{ base: 4, md: 6 }}
                py={{ base: 4, md: 5 }}
                gap={4}
                justifyContent="space-between"
                fontWeight="semibold"
                fontSize={{ base: 'md', lg: 'lg' }}
                lineHeight="base"
                wordBreak="keep-all"
                overflowWrap="break-word"
                _active={{
                  bg: 'blackAlpha.100',
                  _dark: { bg: 'whiteAlpha.100' },
                }}
              >
                <Box as="span" flex="1">
                  {question}
                </Box>
                <Accordion.ItemIndicator
                  flexShrink={0}
                  color="fg.muted"
                  _open={{ color: 'teal.accent' }}
                >
                  <ChevronDown size={18} aria-hidden />
                </Accordion.ItemIndicator>
              </Accordion.ItemTrigger>

              <Accordion.ItemContent>
                <Accordion.ItemBody px={{ base: 4, md: 6 }} pt={0} pb={{ base: 5, md: 6 }}>
                  <Text
                    maxW="65ch"
                    color="fg.muted"
                    fontSize={{ base: 'sm', lg: 'md' }}
                    lineHeight={{ base: '1.65', lg: '1.7' }}
                    wordBreak="keep-all"
                    overflowWrap="break-word"
                  >
                    {answer}
                  </Text>
                </Accordion.ItemBody>
              </Accordion.ItemContent>
            </Accordion.Item>
          ))}
        </Accordion.Root>

        <Box as="nav" aria-label={t('nav.languages')} pt={1}>
          <HStack as="ul" listStyleType="none" p={0} m={0} gap={1.5} flexWrap="wrap">
            {ALL_LANGUAGES.map((code) => {
              const isCurrent = activeLanguage === code;
              const targetPath = localizePath('/', code);
              return (
                <Box as="li" key={code}>
                  <Link
                    asChild
                    display="inline-flex"
                    alignItems="center"
                    minH={{ base: '44px', lg: '32px' }}
                    px={3}
                    borderRadius="full"
                    fontSize="sm"
                    color={isCurrent ? 'fg' : 'fg.muted'}
                    fontWeight={isCurrent ? 'semibold' : 'normal'}
                    bg={isCurrent ? 'bg.muted' : 'transparent'}
                    transitionProperty="background-color, color"
                    transitionDuration="150ms"
                    transitionTimingFunction="ease"
                    _hover={{
                      color: 'fg',
                      bg: isCurrent ? 'bg.muted' : 'blackAlpha.50',
                      textDecoration: 'none',
                      _dark: { bg: isCurrent ? 'bg.muted' : 'whiteAlpha.50' },
                    }}
                    _motionReduce={{ transition: 'none' }}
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
