/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        soc: {
          bg: '#F1C9DC',
          surface: '#F8EAF1',
          sidebar: '#FBEFF4',
          card: '#FFF8FB',
          primary: '#D94F87',
          'primary-hover': '#C13D73',
          secondary: '#E58FAF',
          terracotta: '#A94722',
          plum: '#8F5B9E',
          text: '#392B35',
          muted: '#8C7584',
          border: '#EED7E3',
          success: '#65B89C',
          warning: '#E7B66F',
          danger: '#D75B70',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      borderRadius: {
        card: '22px',
        shell: '28px',
        pill: '9999px',
      },
      boxShadow: {
        soft: '0 10px 30px -12px rgba(120, 56, 86, 0.14)',
        card: '0 6px 20px -8px rgba(132, 65, 96, 0.10)',
        shell: '0 24px 60px -20px rgba(114, 48, 79, 0.22)',
        glow: '0 8px 22px -6px rgba(217, 79, 135, 0.38)',
      },
    },
  },
  plugins: [],
}
