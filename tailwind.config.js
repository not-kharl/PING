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
        orange: { DEFAULT: '#ea580c', soft: '#f59e0b' },
        navy: { DEFAULT: '#2c2218', dark: '#1c1814', dk: '#2a2118' },
        ink: { DEFAULT: '#2c2218', dk: '#f5efe6' },   // text
        page: { DEFAULT: '#fffbf5', dk: '#141210' },  // screen background
        card: { DEFAULT: '#ffffff', dk: '#1f1b16' },  // cards / inputs
        line: { DEFAULT: '#efe6d8', dk: '#332b22' },  // borders, chips
        muted: '#8c7d6b',
        danger: { DEFAULT: '#c62828', dk: '#ff8a80' },
        ok: { DEFAULT: '#2e9b57', dk: '#4cc27f' },
      },
    },
  },
  plugins: [],
};
