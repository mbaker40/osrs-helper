import {
  Badge,
  Button,
  Checkbox,
  createTheme,
  Input,
  Menu,
  Modal,
  Drawer,
  Paper,
  Skeleton,
  Tabs,
  Tooltip,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';
import classes from './components.module.css';

/**
 * Mantine mapped onto the tokens in tokens.css.
 *
 * The look is a refined take on the classic game interface: warm stone surfaces, parchment text,
 * gold lettering. Headings, navigation, tabs, buttons and big numbers use the game's pixel face
 * "RuneScape UF" (self-hosted in src/fonts, only at 16/32/48px); tables, body copy and inputs use
 * the system sans at 14/20 with tabular figures.
 *
 * Colours are overridden through `cssVariablesResolver` and per-component CSS-module classes.
 * Mantine's stylesheet is imported as a cascade layer (styles.layer.css in main.tsx), so nothing
 * here needs `!important`.
 */

// Tuples mirror the --stone-* / --gold-* ramps in tokens.css (tokens.test.ts checks they match).
export const stone: MantineColorsTuple = [
  '#ece0c4',
  '#dccfb0',
  '#c4b594',
  '#a39272',
  '#8a7a5c',
  '#5c4e39',
  '#3f3526',
  '#2f281d',
  '#251f17',
  '#1c1812',
];
export const gold: MantineColorsTuple = [
  '#fff9e0',
  '#fff0b3',
  '#ffe680',
  '#ffdb4d',
  '#ffd024',
  '#f5bd0a',
  '#d9a305',
  '#b38503',
  '#8c6802',
  '#664b01',
];
const PIXEL = "'RuneScape UF', ui-sans-serif, system-ui, sans-serif";
const SANS =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export const theme = createTheme({
  primaryColor: 'gold',
  primaryShade: { dark: 5 },
  autoContrast: true,
  colors: { dark: stone, gold },
  white: '#ece0c4',
  black: '#14110d',
  fontFamily: SANS,
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  // Sans sizes: 12/16 small, 14/20 body. `md` is body too so Mantine defaults land on 14px.
  fontSizes: { xs: '12px', sm: '14px', md: '14px', lg: '16px', xl: '16px' },
  lineHeights: { xs: '1.3334', sm: '1.4286', md: '1.4286', lg: '1.5', xl: '1.5' },
  headings: {
    fontFamily: PIXEL,
    fontWeight: '400',
    sizes: {
      h1: { fontSize: '32px', lineHeight: '40px' },
      h2: { fontSize: '16px', lineHeight: '24px' },
      h3: { fontSize: '16px', lineHeight: '24px' },
      h4: { fontSize: '16px', lineHeight: '24px' },
    },
  },
  // 4px-based scale; the full scale (0…64) is in tokens.css as --space-*.
  spacing: { xs: '8px', sm: '12px', md: '16px', lg: '24px', xl: '32px' },
  radius: { xs: '0px', sm: '2px', md: '4px', lg: '4px', xl: '4px' },
  defaultRadius: 'sm',
  // 640 / 1024 / 1280 / 1600 (xs is an extra small-phone step). Mirrored in postcss.config.cjs.
  breakpoints: { xs: '30em', sm: '40em', md: '64em', lg: '80em', xl: '100em' },
  cursorType: 'pointer',
  focusRing: 'auto',
  respectReducedMotion: true,
  components: {
    Button: Button.extend({
      defaultProps: { variant: 'default' },
      classNames: { root: classes.button },
      vars: () => ({
        root: {
          '--button-height': 'var(--control-height)',
          '--button-fz': 'var(--type-label-size)',
          '--button-padding-x': 'var(--space-12)',
        },
      }),
    }),
    Input: Input.extend({
      classNames: { input: classes.input },
      vars: () => ({
        wrapper: {
          '--input-height': 'var(--control-height)',
          '--input-fz': 'var(--type-body-size)',
        },
      }),
    }),
    Paper: Paper.extend({ classNames: { root: classes.paper } }),
    Tabs: Tabs.extend({ classNames: { list: classes.tabList, tab: classes.tab } }),
    Checkbox: Checkbox.extend({ defaultProps: { color: 'gold' } }),
    Badge: Badge.extend({
      defaultProps: { variant: 'outline', radius: 'sm' },
      classNames: { root: classes.badge },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: { withArrow: true, multiline: true, maw: 320 },
      classNames: { tooltip: classes.tooltip },
    }),
    Menu: Menu.extend({
      classNames: {
        dropdown: classes.menuDropdown,
        item: classes.menuItem,
        label: classes.menuLabel,
      },
    }),
    Modal: Modal.extend({
      defaultProps: { centered: true },
      classNames: {
        content: classes.overlayContent,
        header: classes.overlayHeader,
        title: classes.overlayTitle,
      },
    }),
    Drawer: Drawer.extend({
      classNames: {
        content: classes.overlayContent,
        header: classes.overlayHeader,
        title: classes.overlayTitle,
      },
    }),
    Skeleton: Skeleton.extend({ classNames: { root: classes.skeleton } }),
  },
});

/** Points Mantine's own semantic variables at ours, so stock components pick the tokens up. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {},
  dark: {
    '--mantine-color-body': 'var(--color-bg)',
    '--mantine-color-text': 'var(--color-text)',
    '--mantine-color-dimmed': 'var(--color-text-muted)',
    '--mantine-color-placeholder': 'var(--color-text-muted)',
    '--mantine-color-anchor': 'var(--color-accent)',
    '--mantine-color-error': 'var(--color-danger-emphasis)',
    '--mantine-color-default': 'var(--color-surface-3)',
    '--mantine-color-default-hover': 'var(--stone-6)',
    '--mantine-color-default-color': 'var(--color-accent)',
    '--mantine-color-default-border': 'var(--color-border)',
    '--mantine-color-disabled': 'var(--color-surface-2)',
    '--mantine-color-disabled-color': 'var(--color-text-disabled)',
    '--mantine-color-disabled-border': 'var(--color-border-subtle)',
  },
});
