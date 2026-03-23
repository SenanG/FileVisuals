/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx}', './index.html'],
  theme: {
    extend: {
      colors: {
        bg: '#F3F1EC',
        surface: '#FFFFFF',
        'surface-subtle': '#ECEADF',
        border: '#E0DDD3',
        'text-primary': '#1A1814',
        'text-secondary': '#9A9890',
        'text-hint': '#B8B4AE',
        'accent-green': '#2E7A62',
        'accent-blue': '#6FA8D8',
        'badge-success-bg': '#EAF4EC',
        'badge-success-text': '#3A7858',
      },
      fontFamily: {
        display: ['Syne', 'sans-serif'],
        body: ['DM Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        card: '8px',
        chip: '100px',
        app: '13px',
      },
      boxShadow: {
        card: '0 2px 8px rgba(0,0,0,0.06)',
      },
    },
  },
  plugins: [],
}
