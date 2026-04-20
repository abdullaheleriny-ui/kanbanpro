/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#0B0B12',
        'bg-secondary': '#10101A',
        'bg-tertiary': '#16162A',
        'bg-elevated': '#1E1E38',
        'bg-hover': '#282850',
        'accent-violet': '#7C3AED',
        'accent-violet-light': '#A78BFA',
        'accent-violet-dark': '#6D28D9',
        'accent-cyan': '#06B6D4',
        'accent-cyan-light': '#22D3EE',
        'accent-pink': '#EC4899',
        'accent-green': '#10B981',
        'accent-amber': '#F59E0B',
        'accent-red': '#EF4444',
        'accent-orange': '#F97316',
        'text-bright': '#F5F5FF',
        'text-primary': '#C8C8E0',
        'text-secondary': '#8888A8',
        'text-muted': '#555570',
        'border-subtle': 'rgba(124, 58, 237, 0.12)',
        'border-default': 'rgba(124, 58, 237, 0.2)',
        'border-strong': 'rgba(124, 58, 237, 0.35)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem' }],
      },
      boxShadow: {
        'card': '0 2px 8px rgba(0,0,0,0.4)',
        'card-hover': '0 8px 24px rgba(0,0,0,0.5)',
        'panel': '0 12px 40px rgba(0,0,0,0.6)',
        'dropdown': '0 8px 30px rgba(0,0,0,0.6), 0 0 0 1px rgba(124, 58, 237, 0.15)',
        'glow': '0 0 30px rgba(124, 58, 237, 0.2)',
        'glow-strong': '0 0 40px rgba(124, 58, 237, 0.3)',
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #7C3AED, #06B6D4)',
        'gradient-brand-hover': 'linear-gradient(135deg, #6D28D9, #0891B2)',
        'gradient-warm': 'linear-gradient(135deg, #7C3AED, #EC4899)',
        'gradient-cool': 'linear-gradient(135deg, #06B6D4, #10B981)',
        'gradient-sidebar': 'linear-gradient(180deg, #10101A, #0B0B12)',
        'gradient-card': 'linear-gradient(135deg, rgba(124,58,237,0.06), rgba(6,182,212,0.03))',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-up': 'slideUp 0.25s ease-out',
        'slide-right': 'slideRight 0.2s ease-out',
        'glow-pulse': 'glowPulse 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideRight: {
          '0%': { opacity: '0', transform: 'translateX(-10px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(124, 58, 237, 0.15)' },
          '50%': { boxShadow: '0 0 30px rgba(124, 58, 237, 0.3)' },
        },
      },
    },
  },
  plugins: [],
};
