import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Sidebar from mockup — deep navy
        sidebar: {
          DEFAULT: '#0F172A',
          fg: '#E2E8F0',
          muted: '#94A3B8',
          active: '#1D4ED8',
        },
        accent: {
          DEFAULT: '#1D4ED8',
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          500: '#3B82F6',
          600: '#1D4ED8',
          700: '#1E40AF',
        },
        status: {
          ok: '#16A34A',
          warn: '#F59E0B',
          bad: '#DC2626',
          neutral: '#64748B',
          info: '#3B82F6',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(0 0 0 / 0.04), 0 1px 3px 0 rgb(0 0 0 / 0.06)',
      },
    },
  },
  plugins: [],
};
export default config;
