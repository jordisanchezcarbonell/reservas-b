import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        cream: '#FBF7F0',
        'cream-soft': '#F4EEE2',
        charcoal: '#2A2A28',
        'charcoal-soft': '#5B5B57',
        terracotta: {
          DEFAULT: '#C8553D',
          dark: '#A8442F',
          soft: '#E8A18F',
        },
        olive: {
          DEFAULT: '#7A8B5B',
          dark: '#5E6D44',
          soft: '#B7C39A',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-fraunces)', 'Georgia', 'serif'],
      },
      borderRadius: {
        '2xl': '1.25rem',
      },
      boxShadow: {
        warm: '0 1px 2px rgba(42, 42, 40, 0.05), 0 4px 12px rgba(42, 42, 40, 0.04)',
      },
    },
  },
  plugins: [],
};

export default config;
