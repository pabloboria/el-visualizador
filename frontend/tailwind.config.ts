import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // ── Paleta Apralize (core, sin cambios de marca) ──────────────
        primary: {
          DEFAULT: 'rgb(var(--color-primary-rgb) / <alpha-value>)',
          light:   'rgb(var(--color-primary-light-rgb) / <alpha-value>)',
          dark:    'rgb(var(--color-primary-dark-rgb) / <alpha-value>)',
        },
        accent:  'rgb(var(--color-accent-rgb) / <alpha-value>)',
        success: '#10B981',
        warning: '#F59E0B',
        danger:  '#EF4444',
        leakage: '#F97316',
        muted:   '#64748B',

        // ── Superficie (jerarquía de fondo) ───────────────────────────
        surface: {
          0: '#FFFFFF',
          1: '#F8FAFC',
          2: '#F1F5F9',
          3: '#E2E8F0',
        },

        // ── Texto (tokens semánticos) ─────────────────────────────────
        ink: {
          DEFAULT:   '#1E293B',
          secondary: '#64748B',
          tertiary:  '#94A3B8',
          disabled:  '#CBD5E1',
        },

        // ── Bordes (alpha-based para más flexibilidad) ────────────────
        border: {
          subtle:  'rgba(15,23,42,0.06)',
          DEFAULT: 'rgba(15,23,42,0.10)',
          strong:  'rgba(15,23,42,0.18)',
        },

        // Backward-compat aliases (no romper código existente)
        'text-primary':   '#1E293B',
        'text-secondary': '#64748B',
      },

      // ── Fondo de página ────────────────────────────────────────────
      backgroundColor: {
        page: '#F8FAFC',
      },

      // ── Tipografía ─────────────────────────────────────────────────
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },

      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '1rem'    }],  // 10px — labels uppercase
        xs:    ['0.75rem',  { lineHeight: '1.125rem' }],  // 12px
        sm:    ['0.875rem', { lineHeight: '1.375rem' }],  // 14px
        base:  ['1rem',     { lineHeight: '1.5rem'   }],  // 16px
        lg:    ['1.125rem', { lineHeight: '1.75rem'  }],  // 18px
        xl:    ['1.25rem',  { lineHeight: '1.875rem' }],  // 20px
        '2xl': ['1.5rem',   { lineHeight: '2rem'     }],  // 24px
        '3xl': ['1.875rem', { lineHeight: '2.375rem' }],  // 30px
        '4xl': ['2.25rem',  { lineHeight: '2.75rem'  }],  // 36px — KPI value
        '5xl': ['3rem',     { lineHeight: '1'        }],  // 48px
        '6xl': ['3.75rem',  { lineHeight: '1'        }],  // 60px
        '7xl': ['4.5rem',   { lineHeight: '1'        }],  // 72px
        '8xl': ['6rem',     { lineHeight: '1'        }],  // 96px — HookSlide
        '9xl': ['8rem',     { lineHeight: '1'        }],  // 128px
      },

      letterSpacing: {
        label:   '0.08em',   // uppercase labels
        widest:  '0.16em',   // presentación
        tightest: '-0.04em', // display numbers
      },

      // ── Border radius ─────────────────────────────────────────────
      borderRadius: {
        none: '0',
        xs:   '4px',
        sm:   '6px',
        DEFAULT: '8px',
        md:   '10px',
        lg:   '12px',
        xl:   '16px',
        '2xl': '20px',
        '3xl': '24px',
        full: '9999px',
      },

      // ── Sistema de sombras (4 niveles) ────────────────────────────
      boxShadow: {
        xs:      '0 1px 2px rgba(15,23,42,0.04)',
        sm:      '0 1px 3px rgba(15,23,42,0.06), 0 1px 2px rgba(15,23,42,0.04)',
        DEFAULT: '0 2px 8px rgba(15,23,42,0.08), 0 1px 3px rgba(15,23,42,0.05)',
        md:      '0 4px 16px rgba(15,23,42,0.10), 0 2px 6px rgba(15,23,42,0.06)',
        lg:      '0 8px 32px rgba(15,23,42,0.12), 0 4px 12px rgba(15,23,42,0.07)',
        xl:      '0 16px 48px rgba(15,23,42,0.16), 0 8px 20px rgba(15,23,42,0.08)',
        // Semánticas
        'focus-ring':  '0 0 0 3px rgba(59,130,246,0.30)',
        'danger-ring': '0 0 0 2px rgba(239,68,68,0.30), 0 6px 24px rgba(239,68,68,0.18)',
        inner:         'inset 0 1px 3px rgba(15,23,42,0.06)',
      },

      // ── Duraciones de transición (sistema de tokens) ──────────────
      transitionDuration: {
        fast:   '120ms',
        normal: '220ms',
        slow:   '400ms',
        slower: '600ms',
      },

      // ── Curvas de easing (design tokens) ─────────────────────────
      transitionTimingFunction: {
        spring:     'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'ease-out': 'cubic-bezier(0, 0, 0.2, 1)',
        'ease-in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },

      // ── Spacing extras ────────────────────────────────────────────
      spacing: {
        '4.5': '1.125rem',
        '13':  '3.25rem',
        '18':  '4.5rem',
      },

      // ── font-variant-numeric (backward-compat) ────────────────────
      fontVariantNumeric: {
        tabular: 'tabular-nums',
      },
    },
  },
  plugins: [],
} satisfies Config
