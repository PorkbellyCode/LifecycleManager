const plugin = require('tailwindcss/plugin');
const { palette, fontSize } = require('./src/ui/tokens');

const toVars = (colors) =>
  Object.fromEntries(Object.entries(colors).map(([k, v]) => [`--color-${k}`, v]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(palette.light).map((k) => [k, `var(--color-${k})`])),
      fontSize: Object.fromEntries(Object.entries(fontSize).map(([k, v]) => [k, `${v}px`])),
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': toVars(palette.light),
        '@media (prefers-color-scheme: dark)': { ':root': toVars(palette.dark) },
      });
    }),
  ],
};
