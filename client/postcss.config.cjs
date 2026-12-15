// Breakpoints: 640 / 1024 / 1280 / 1600 (xs is an extra small-phone step). Keep in step with
// src/theme/theme.ts and the note in src/theme/tokens.css.
module.exports = {
  plugins: {
    'postcss-preset-mantine': {},
    'postcss-simple-vars': {
      variables: {
        'mantine-breakpoint-xs': '30em',
        'mantine-breakpoint-sm': '40em',
        'mantine-breakpoint-md': '64em',
        'mantine-breakpoint-lg': '80em',
        'mantine-breakpoint-xl': '100em',
      },
    },
  },
};
