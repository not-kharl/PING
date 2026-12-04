/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // dark mode is switched by the in-app toggle (see src/theme.js)
  darkMode: 'class',
  theme: {
    extend: {
      // Same palette as src/theme.js. Light values are the plain names;
      // dark values are used with the dark: prefix (e.g. bg-card dark:bg-card-dk).
      colors: {
        orange: { DEFAULT: '#f4511e', soft: '#ff7a4d' },
        navy: { DEFAULT: '#1c2b3d', dark: '#14202e', dk: '#2a4262' },
        ink: { DEFAULT: '#1c2b3d', dk: '#e3e9f2' },   // text
        page: { DEFAULT: '#f4f4f4', dk: '#161e29' },  // screen background
        card: { DEFAULT: '#ffffff', dk: '#1f2a39' },  // cards / inputs
        line: { DEFAULT: '#e6e6e6', dk: '#2f3b4e' },  // borders, chips
        muted: '#8a96a3',
        danger: { DEFAULT: '#c62828', dk: '#ff8a80' },
        ok: { DEFAULT: '#2e9b57', dk: '#4cc27f' },
      },
    },
  },
  plugins: [],
};
