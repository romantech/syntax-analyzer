import {
  createSystem,
  defaultConfig,
  defineConfig,
  defineRecipe,
  defineSlotRecipe,
} from '@chakra-ui/react';
import {
  accordionAnatomy,
  cardAnatomy,
  checkboxAnatomy,
  dialogAnatomy,
  drawerAnatomy,
  menuAnatomy,
  popoverAnatomy,
  switchAnatomy,
  tabsAnatomy,
  toastAnatomy,
  tooltipAnatomy,
} from '@chakra-ui/react/anatomy';

const pretendardFontFamily =
  '"Pretendard Variable", system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const fontFamily = `var(--app-font-family, ${pretendardFontFamily})`;

const config = defineConfig({
  // next-themes puts one explicit mode on <html>, the root of the semantic tokens.
  conditions: { light: '.light &, &.light', dark: '.dark &, &.dark' },
  theme: {
    breakpoints: { lg: '62em' },
    keyframes: {
      'skeleton-pulse': {
        from: { backgroundColor: 'var(--start-color)' },
        to: { backgroundColor: 'var(--end-color)' },
      },
    },
    tokens: {
      fonts: {
        body: { value: fontFamily },
        heading: { value: fontFamily },
        brand: { value: pretendardFontFamily },
      },
      lineHeights: { base: { value: 1.5 } },
    },
    semanticTokens: {
      colors: {
        bg: {
          DEFAULT: { value: { _dark: '{colors.gray.950}' } },
          panel: { value: { _dark: '{colors.gray.900}' } },
          overlayPanel: { value: { base: '{colors.bg.panel}', _dark: '#242427' } },
          overlayButton: { value: { _dark: '#2f2f33' } },
          tagPickerButton: { value: { _dark: '#36363a' } },
          subtle: { value: { _dark: '{colors.gray.900}' } },
          muted: { value: { _dark: '{colors.gray.800}' } },
        },
        fg: {
          error: { value: { _light: '{colors.red.700}', _dark: '{colors.red.400}' } },
        },
        border: { DEFAULT: { value: { _dark: '#363739' } } },
        gray: { focusRing: { value: { _light: '{colors.gray.500}' } } },
        teal: {
          accent: { value: { _light: '{colors.teal.600}', _dark: '{colors.teal.300}' } },
          action: {
            value: { _light: 'color-mix(in srgb, {colors.teal.600} 70%, {colors.teal.700})' },
          },
          border: { value: { _light: '{colors.teal.action}' } },
          solid: { value: { _light: '{colors.teal.action}', _dark: '{colors.teal.accent}' } },
          contrast: { value: { _light: '{colors.white}', _dark: '{colors.teal.950}' } },
          subtle: {
            value: { _light: 'color-mix(in srgb, {colors.teal.action} 8%, {colors.white})' },
          },
          muted: {
            value: { _light: 'color-mix(in srgb, {colors.teal.action} 14%, {colors.white})' },
          },
          emphasized: {
            value: { _light: 'color-mix(in srgb, {colors.teal.action} 17%, {colors.white})' },
          },
          focusRing: { value: '{colors.gray.focusRing}' },
          fg: {
            value: { _light: 'color-mix(in srgb, {colors.teal.600} 38%, {colors.teal.700})' },
          },
        },
      },
    },
    textStyles: {
      button: { value: { lineHeight: 1.2 } },
      showcaseGradient: {
        value: {
          '--showcase-end':
            'color-mix(in srgb, var(--chakra-colors-green-600) 30%, var(--chakra-colors-yellow-600))',
          bgImage:
            'linear-gradient(to right, var(--chakra-colors-teal-accent), var(--showcase-end) var(--showcase-stop, 70%))',
          bgClip: 'text',
          color: 'transparent',
          _light: {
            bgImage:
              'linear-gradient(to right, var(--chakra-colors-teal-accent), var(--chakra-colors-green-600) calc(var(--showcase-stop, 70%) / 2), var(--showcase-end) var(--showcase-stop, 70%))',
          },
          _dark: { '--showcase-end': 'colors.yellow.400' },
        },
      },
    },
    recipes: {
      heading: defineRecipe({ base: { fontWeight: 'bold' } }),
      container: defineRecipe({ base: { px: 4 } }),
      button: defineRecipe({
        defaultVariants: { variant: 'surface' },
        base: {
          borderRadius: 'md',
          borderWidth: 0,
          fontWeight: 'semibold',
          '&[data-part="close-trigger"]:enabled': { cursor: 'pointer' },
          _disabled: { opacity: 0.4 },
        },
        variants: {
          size: {
            xs: { h: 6, minW: 6, px: 2, fontSize: 'xs', textStyle: 'button' },
            sm: { h: 8, minW: 8, px: 3, fontSize: 'sm', textStyle: 'button' },
            md: { fontSize: 'md', textStyle: 'button' },
            lg: { h: 12, minW: 12, px: 6, fontSize: 'lg', gap: 2, textStyle: 'button' },
          },
          variant: {
            surface: { _dark: { shadowColor: 'border' } },
            ghost: { _active: { bg: 'colorPalette.muted' } },
            outline: {
              borderColor: 'colorPalette.border',
              _active: { bg: 'colorPalette.muted' },
            },
            subtle: {
              _hover: { _disabled: { bg: 'colorPalette.subtle' } },
              _active: { bg: 'colorPalette.emphasized' },
              _dark: {
                bg: 'var(--subtle-button-bg, {colors.colorPalette.muted})',
                _hover: {
                  bg: 'colorPalette.emphasized',
                  _disabled: { bg: 'colorPalette.muted' },
                },
              },
            },
            plain: { color: 'inherit', p: 0, minW: 0, h: 'auto' },
          },
        },
      }),
      input: defineRecipe({
        base: {
          borderRadius: 'md',
          _placeholder: { color: 'fg.muted', opacity: 1 },
        },
        variants: {
          size: { md: { fontSize: 'md', lineHeight: 'base', px: 4 } },
          variant: {
            outline: {
              _focus: {
                borderColor: 'var(--focus-color)',
                _invalid: { borderColor: 'var(--error-color)' },
              },
            },
          },
        },
      }),
      textarea: defineRecipe({
        base: {
          borderRadius: 'md',
          _placeholder: { color: 'fg.muted', opacity: 1 },
        },
      }),
      badge: defineRecipe({
        base: { borderRadius: '2px', fontWeight: 'semibold', textTransform: 'uppercase' },
        variants: { size: { sm: { minH: 0, px: 1, lineHeight: 'base' } } },
      }),
      skeleton: defineRecipe({
        compoundVariants: [
          {
            loading: true,
            variant: 'pulse',
            css: {
              '--start-color': 'colors.gray.100',
              '--end-color': 'colors.gray.400',
              bg: 'gray.200',
              opacity: 0.7,
              animation: 'skeleton-pulse linear infinite alternate',
              animationDuration: '0.8s',
              _dark: {
                '--start-color': 'colors.gray.800',
                '--end-color': 'colors.gray.600',
                bg: 'gray.700',
              },
              _motionReduce: { animation: 'none' },
            },
          },
        ],
      }),
      separator: defineRecipe({ base: { opacity: 0.6, _dark: { opacity: 0.8 } } }),
    },
    slotRecipes: {
      card: defineSlotRecipe({
        slots: cardAnatomy.keys(),
        base: { root: { borderRadius: 'md' } },
        variants: {
          variant: { outline: { root: { bg: 'bg' } }, subtle: { root: { bg: 'bg.subtle' } } },
        },
      }),
      accordion: defineSlotRecipe({
        slots: accordionAnatomy.keys(),
        base: {
          itemTrigger: {
            cursor: 'pointer',
            px: 4,
            borderRadius: 0,
            fontWeight: 'normal',
            transitionProperty: 'background-color, color',
            transitionDuration: '150ms',
            transitionTimingFunction: 'ease',
            '@media (hover: hover) and (pointer: fine)': {
              _hover: { bg: 'blackAlpha.50', _dark: { bg: 'whiteAlpha.50' } },
            },
            _motionReduce: { transition: 'none' },
          },
          itemContent: {
            _open: {
              animationName: 'expand-height, fade-in',
              animationDuration: '220ms',
              animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
              _motionReduce: { animation: 'none' },
            },
            _closed: {
              animationName: 'collapse-height, fade-out',
              animationDuration: '180ms',
              animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
              _motionReduce: { animation: 'none' },
            },
          },
          itemBody: { px: 4, pt: 2, pb: 5 },
          itemIndicator: {
            color: 'inherit',
            transitionProperty: 'transform, rotate, color',
            transitionDuration: '200ms',
            transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
            _motionReduce: { transition: 'none' },
          },
        },
        variants: {
          variant: {
            outline: {
              item: { borderTopWidth: 1, borderBottomWidth: 0, _last: { borderBottomWidth: 1 } },
            },
          },
        },
      }),
      tabs: defineSlotRecipe({
        slots: tabsAnatomy.keys(),
        variants: {
          variant: {
            line: {
              list: { _horizontal: { borderBottomWidth: 2 } },
              trigger: {
                fontSize: 'md',
                fontWeight: 'normal',
                lineHeight: 'base',
                '&[aria-selected=false]': { _hover: { color: 'fg' } },
                _selected: {
                  _horizontal: {
                    '--indicator-color': 'colors.teal.accent',
                    '--indicator-offset-y': '-2px',
                  },
                },
              },
            },
          },
        },
      }),
      switch: defineSlotRecipe({
        slots: switchAnatomy.keys(),
        variants: {
          size: { md: { root: { '--switch-width': '2.125rem' } } },
          variant: {
            solid: {
              control: {
                p: 0.5,
                bg: 'gray.500',
                _checked: { bg: 'teal.accent' },
              },
              thumb: {
                boxSize: 4,
                scale: 1,
                _motionReduce: { transition: 'none' },
                boxShadow: 'none',
                _checked: { _dark: { bg: 'black' } },
              },
            },
          },
        },
      }),
      checkbox: defineSlotRecipe({
        slots: checkboxAnatomy.keys(),
        variants: {
          variant: {
            solid: {
              control: {
                borderColor: { _light: 'gray.500', _dark: 'gray.400' },
                '&:is([data-state=checked], [data-state=indeterminate])': {
                  bg: 'colorPalette.solid',
                  color: 'colorPalette.contrast',
                  borderColor: 'colorPalette.solid',
                },
              },
            },
          },
        },
      }),
      // Chakra's open/closed preset selectors override a plain reduced-motion declaration.
      drawer: defineSlotRecipe({
        slots: drawerAnatomy.keys(),
        base: {
          backdrop: { _motionReduce: { animation: 'none!' } },
          content: { _motionReduce: { animation: 'none!' } },
        },
      }),
      dialog: defineSlotRecipe({
        slots: dialogAnatomy.keys(),
        base: {
          backdrop: {
            _motionReduce: { animation: 'none!' },
          },
          content: {
            bg: 'bg.overlayPanel',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'md',
            boxShadow: 'sm',
            _motionReduce: { animation: 'none!' },
          },
        },
      }),
      menu: defineSlotRecipe({
        slots: menuAnatomy.keys(),
        base: {
          content: {
            '--menu-bg': 'colors.bg.overlayPanel',
            bg: 'var(--menu-bg)',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'md',
            boxShadow: 'sm',
            _motionReduce: { animation: 'none' },
          },
          item: {
            cursor: 'pointer',
            borderRadius: 'sm',
          },
          itemIndicator: {
            color: 'teal.accent',
          },
        },
      }),
      popover: defineSlotRecipe({
        slots: popoverAnatomy.keys(),
        base: {
          content: {
            '--popover-bg': 'colors.bg.overlayPanel',
            bg: 'var(--popover-bg)',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'md',
            boxShadow: 'sm',
            _motionReduce: { animation: 'none' },
          },
          arrowTip: {
            borderColor: 'border',
          },
        },
      }),
      tooltip: defineSlotRecipe({
        slots: tooltipAnatomy.keys(),
        base: {
          content: {
            '--tooltip-bg': 'colors.bg.overlayPanel',
            bg: 'var(--tooltip-bg)',
            color: 'fg',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'md',
            boxShadow: 'sm',
            _motionReduce: { animation: 'none' },
          },
          arrowTip: {
            borderColor: 'border',
          },
        },
      }),
      toast: defineSlotRecipe({
        slots: toastAnatomy.keys(),
        base: {
          root: {
            _motionReduce: { transition: 'none' },
          },
        },
      }),
    },
  },
  globalCss: {
    html: { color: 'fg', bg: 'bg' },
    '[lang]:lang(ja)': {
      '--app-font-family':
        '"Pretendard JP Variable", "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", system-ui, sans-serif',
      fontFamily: 'var(--app-font-family)',
    },
    '[lang]:lang(zh-Hans)': {
      '--app-font-family':
        '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif',
      fontFamily: 'var(--app-font-family)',
    },
    body: {
      paddingLeft: 'env(safe-area-inset-left, 0px)',
      paddingRight: 'env(safe-area-inset-right, 0px)',
    },
    ':where(a[href], button, [tabindex]):focus-visible': {
      outline: '2px solid',
      outlineColor: 'colorPalette.focusRing',
      outlineOffset: '2px',
    },
    '*::-webkit-scrollbar': { width: '6px', height: '6px' },
    '*::-webkit-scrollbar-track': { background: 'transparent' },
    '*::-webkit-scrollbar-thumb': { backgroundColor: 'gray.500', borderRadius: 'full' },
    '*::-webkit-scrollbar-thumb:hover': { backgroundColor: 'fg.muted' },
    '*': {
      fontFeatureSettings: 'normal',
      '@supports not selector(::-webkit-scrollbar)': {
        scrollbarWidth: 'thin',
        scrollbarColor: 'var(--chakra-colors-gray-500) transparent',
      },
    },
  },
});

export const system = createSystem(defaultConfig, config);
