/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Fira Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"Fira Code"', '"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        shell: {
          bg: '#0D261C',
          surface: '#16382A',
          active: '#194231',
          border: '#1E4635',
        },
        surface: {
          canvas: '#F4F8F5',
          card: '#FFFFFF',
          muted: '#EBF2ED',
          border: '#D5E3DA',
          input: '#738C7E',
        },
        brand: {
          800: '#14532D',
          700: '#15803D',
          600: '#16A34A',
          500: '#22C55E',
          100: '#DCFCE7',
          50: '#F0FDF4',
        },
        hydro: {
          900: '#164E63',
          700: '#0E7490',
          600: '#0891B2',
          200: '#A5F3FC',
          50: '#ECFEFF',
        },
      },
    },
  },
  plugins: [],
};
