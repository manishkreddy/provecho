import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        provecho: {
          primary: '#176B45',
          primaryDark: '#115235',
          secondary: '#2E9D68',
          light: '#EAF5EE',
          bg: '#F8FAF7',
          tint: '#F1F6F2',
          accent: '#E07A2E',
          accentTint: '#FDF3EB',
          accentText: '#9A4A10',
          lime: '#F4A340',
          text: '#1C241F',
          muted: '#4E5D54',
          border: '#DCE5DE',
          borderStrong: '#B8C9BD',
        },
        // Re-tone the light emerald steps used across older pages to the new borders/tints.
        emerald: {
          50: '#F1F6F2',
          100: '#DCE5DE',
          200: '#B8C9BD',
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
