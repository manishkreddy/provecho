import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Colours come from CSS variables (RGB triplets in globals.css) so dark mode can swap them.
        provecho: {
          primary: 'rgb(var(--pv-primary) / <alpha-value>)',
          primaryDark: 'rgb(var(--pv-primary-dark) / <alpha-value>)',
          secondary: 'rgb(var(--pv-secondary) / <alpha-value>)',
          light: 'rgb(var(--pv-light) / <alpha-value>)',
          bg: 'rgb(var(--pv-bg) / <alpha-value>)',
          tint: 'rgb(var(--pv-tint) / <alpha-value>)',
          accent: 'rgb(var(--pv-accent) / <alpha-value>)',
          accentTint: 'rgb(var(--pv-accent-tint) / <alpha-value>)',
          accentText: 'rgb(var(--pv-accent-text) / <alpha-value>)',
          lime: 'rgb(var(--pv-lime) / <alpha-value>)',
          text: 'rgb(var(--pv-text) / <alpha-value>)',
          muted: 'rgb(var(--pv-muted) / <alpha-value>)',
          border: 'rgb(var(--pv-border) / <alpha-value>)',
          borderStrong: 'rgb(var(--pv-border-strong) / <alpha-value>)',
        },
        // Re-tone the light emerald steps used across older pages to the new borders/tints.
        emerald: {
          50: 'rgb(var(--pv-tint) / <alpha-value>)',
          100: 'rgb(var(--pv-border) / <alpha-value>)',
          200: 'rgb(var(--pv-border-strong) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
      },
      borderRadius: {
        card: '24px',
      },
    },
  },
  plugins: [],
};

export default config;
