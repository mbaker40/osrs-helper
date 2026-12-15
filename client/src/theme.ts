import { createTheme, type MantineColorsTuple } from '@mantine/core';

/**
 * The look: dark carved stone and old wood, gold lettering, bevelled panels — a nod to the
 * classic game interface without copying its art. Headings and controls use a chunky pixel
 * face; anything you read closely (tables, numbers, notes) stays in a clean sans.
 */
const gold: MantineColorsTuple = [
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
// Mantine's dark palette drives backgrounds and text in dark mode; here it is stone and parchment.
const dark: MantineColorsTuple = [
  '#ece0c4',
  '#d6c7a4',
  '#b5a37f',
  '#8e7d5c',
  '#5a4b35',
  '#3d3325',
  '#30281d',
  '#251f16',
  '#1c1710',
  '#14100b',
];
const blood: MantineColorsTuple = [
  '#ffe8e6',
  '#ffc9c4',
  '#f79a92',
  '#ee6b60',
  '#e44a3d',
  '#d93225',
  '#bd2419',
  '#9b1b12',
  '#79140d',
  '#580d08',
];

export const theme = createTheme({
  primaryColor: 'gold',
  primaryShade: { dark: 5 },
  colors: { gold, dark, blood },
  fontFamily: '"Source Sans 3", "Segoe UI", system-ui, sans-serif',
  fontFamilyMonospace: 'ui-monospace, Menlo, monospace',
  headings: {
    fontFamily: '"Pixelify Sans", "Source Sans 3", system-ui, sans-serif',
    fontWeight: '600',
    sizes: {
      h1: { fontSize: '2.1rem', lineHeight: '1.1' },
      h2: { fontSize: '1.5rem', lineHeight: '1.15' },
      h3: { fontSize: '1.15rem', lineHeight: '1.2' },
    },
  },
  defaultRadius: 2,
  cursorType: 'pointer',
  components: {
    Button: { defaultProps: { variant: 'default' }, classNames: { root: 'osrs-btn' } },
    Paper: { classNames: { root: 'stone-panel' } },
    Tabs: { classNames: { tab: 'osrs-tab', list: 'osrs-tab-list' } },
    Checkbox: { defaultProps: { color: 'gold', iconColor: 'dark.8' } },
    Badge: { defaultProps: { variant: 'outline', radius: 2 } },
    Tooltip: { defaultProps: { withArrow: true, multiline: true, maw: 320 } },
    NumberInput: { classNames: { input: 'osrs-input' } },
    TextInput: { classNames: { input: 'osrs-input' } },
    NativeSelect: { classNames: { input: 'osrs-input' } },
    Textarea: { classNames: { input: 'osrs-input' } },
  },
});
