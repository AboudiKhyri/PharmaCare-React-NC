import forms from '@tailwindcss/forms'

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        primary: 'rgb(var(--primary-rgb) / <alpha-value>)',
        'on-primary': 'var(--on-primary)',
        secondary: '#5b5f5f',
        tertiary: 'var(--tertiary)',
        background: 'var(--background)',
        surface: 'var(--surface)',
        'on-background': 'var(--on-background)',
        'on-surface': 'var(--on-surface)',
        'outline-variant': 'var(--outline-variant)'
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(15, 23, 42, 0.05)'
      },
      scale: {
        98: '0.98'
      }
    }
  },
  plugins: [forms]
}
