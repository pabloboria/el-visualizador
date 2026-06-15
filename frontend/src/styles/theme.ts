// Paleta oficial Apralize — brief Sección 6
// primary y accent son getters dinámicos que leen las CSS variables del branding activo

function readCSSVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

export const colors = {
  get primary() { return readCSSVar('--color-primary', '#1E3A5F') },
  get accent()  { return readCSSVar('--color-accent',  '#3B82F6') },
  success: '#10B981',
  warning: '#F59E0B',
  danger:  '#EF4444',
  leakage: '#F97316',
  background: '#F8FAFC',
  surface:    '#FFFFFF',
  textPrimary:   '#1E293B',
  textSecondary: '#64748B',
  border:     '#E2E8F0',
  canvasBg:   '#EEF2F7',
  canvasDot:  '#C8D3DF',
  surfaceAlt: '#F0F4F8',
}

export type AppColor = string

// Colores semáforo para Ops Canvas
export const trafficLight = {
  red: colors.danger,
  yellow: colors.warning,
  green: colors.success,
} as const

// Colores para payback
export const paybackColor = (months: number) => {
  if (months <= 6) return colors.success
  if (months <= 12) return colors.warning
  return colors.danger
}

// Colores para DUP%
export const dupColor = (pct: number) => {
  if (pct >= 80) return colors.danger
  if (pct >= 50) return colors.warning
  return colors.success
}

// Colores para latencia de datos
export const latencyColor = (hours: number) => {
  if (hours < 1) return colors.success
  if (hours <= 24) return colors.warning
  return colors.danger
}
