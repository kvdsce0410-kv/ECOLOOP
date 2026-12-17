/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#eef7f2',
          100: '#d5ece0',
          200: '#add9c2',
          300: '#78bf9c',
          400: '#45a076',
          500: '#238258',
          600: '#166644',
          700: '#125137',
          800: '#0f412d',
          900: '#0c3525',
          950: '#061e15',
        },
        mint: {
          50: '#f3fbf7',
          100: '#e2f6ec',
          200: '#c7edd9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(15, 65, 45, 0.08), 0 1px 4px -1px rgba(15, 65, 45, 0.04)',
        soft: '0 12px 32px -8px rgba(16, 185, 129, 0.16)',
      },
    },
  },
  plugins: [],
};
