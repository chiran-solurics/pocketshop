/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './features/**/*.{ts,tsx}', './shared/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: '#0F4C45',
        accent: '#F2A541',
        surface: '#FFFFFF',
        canvas: '#F5F7F6',
        ink: '#1B2420',
        muted: '#6B7A75',
        danger: '#C0392B',
      },
      borderRadius: {
        card: '12px',
      },
    },
  },
  plugins: [],
};
