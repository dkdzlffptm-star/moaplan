/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#3186FF',
          50: '#EEF5FF',
          100: '#D9E8FF',
          200: '#B9D6FF',
          300: '#8CBEFF',
          400: '#5A9EFF',
          500: '#3186FF',
          600: '#1B6BE8',
          700: '#1655BA',
          800: '#164592',
          900: '#173C78',
        },
        ink: {
          DEFAULT: '#191F28',
          soft: '#4E5968',
          mute: '#8B95A1',
          faint: '#B0B8C1',
        },
        surface: '#F7F8FA',
      },
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          "'Apple SD Gothic Neo'",
          "'Malgun Gothic'",
          "'Noto Sans KR'",
          'sans-serif',
        ],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
        '4xl': '1.75rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 24, 39, 0.04), 0 4px 16px rgba(17, 24, 39, 0.04)',
        float: '0 8px 24px rgba(49, 134, 255, 0.28)',
        sheet: '0 -8px 32px rgba(17, 24, 39, 0.12)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'sheet-up': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop': {
          '0%': { transform: 'scale(0.92)', opacity: '0' },
          '60%': { transform: 'scale(1.02)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 260ms ease-out both',
        'sheet-up': 'sheet-up 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 200ms ease-out both',
        pop: 'pop 220ms ease-out both',
      },
    },
  },
  plugins: [],
};
