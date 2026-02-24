/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f4f8ff',
          100: '#e9f0ff',
          200: '#cedeff',
          300: '#a8c3ff',
          400: '#7aa1ff',
          500: '#517dff',
          600: '#395fff',
          700: '#2f4ceb',
          800: '#2d41be',
          900: '#2b3b95',
        },
      },
    },
  },
  plugins: [],
};
