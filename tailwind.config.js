import forms from '@tailwindcss/forms'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./*.html', './partials/**/*.html', './src/**/*.js'],
  theme: {
    extend: {
      screens: { xs: '360px' }, // very small phones keep scrolling card rows; xs+ switches to a 2-up grid
      colors: {
        red: { 50: '#FFE3E9', 100: '#FFD0DA', 400: '#FF1A4B', 600: '#E0063A', 800: '#B8002F', 900: '#8A1332' },
        ink: { DEFAULT: '#0B1F3A', muted: '#3F4A5E', soft: '#6B7485', faint: '#9AA1AE' },
        navy: '#13294B',
        paper: '#FFFAF8',
        sunk: '#F7EFEF',
        line: { DEFAULT: '#EDE2E3', strong: '#DDD0D2' },
        sunny: { DEFAULT: '#FFC83D', 700: '#B5811F' },
        success: '#1F8A5B',
        danger: '#B00020',
      },
      fontFamily: {
        display: ['Fredoka', 'ui-rounded', 'sans-serif'],
        sans: ['Figtree', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: { '4xl': '28px' },
      boxShadow: {
        pill: '0 2px 10px rgba(11,31,58,.1)',
        lift: '0 12px 28px rgba(11,31,58,.1)',
        sheet: '0 24px 60px rgba(11,31,58,.18)',
      },
      transitionTimingFunction: { soft: 'cubic-bezier(.22,1,.36,1)' },
      keyframes: {
        megaItem: { from: { opacity: 0, transform: 'translateY(12px)', filter: 'blur(3px)' }, to: { opacity: 1, transform: 'none', filter: 'none' } },
        megaTile: { from: { opacity: 0, transform: 'translateY(16px) scale(.97)' }, to: { opacity: 1, transform: 'none' } },
        drop: { from: { transform: 'translateY(-100%)' }, to: { transform: 'none' } },
        ring: { '0%': { backgroundPosition: '0 0, 0% 50%' }, '100%': { backgroundPosition: '0 0, 300% 50%' } },
      },
      animation: {
        megaItem: 'megaItem .55s cubic-bezier(.22,1,.36,1) both',
        megaTile: 'megaTile .7s cubic-bezier(.22,1,.36,1) .32s both',
        drop: 'drop .5s cubic-bezier(.22,1,.36,1)',
        ring: 'ring 6s linear infinite',
      },
    },
  },
  plugins: [forms({ strategy: 'class' })],
}
