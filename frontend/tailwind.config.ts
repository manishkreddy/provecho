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
          primaryDark: '#0F4C30',
          secondary: '#2E9D68',
          light: '#EAF5EE',
          bg: '#F8FAF7',
          accent: '#F4A340',
          lime: '#C8F169',
          text: '#202A24',
          muted: '#66736B',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '1rem',
      },
    },
  },
  plugins: [],
};

export default config;
