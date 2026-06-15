import { create } from 'zustand'

interface BrandingState {
  primaryColor: string
  accentColor: string
  logoUrl: string | null
  displayName: string
  applyBranding: (company: {
    primary_color?: string | null
    accent_color?: string | null
    logo_url?: string | null
    name: string
  }) => void
  resetBranding: () => void
}

const DEFAULTS = {
  primary:      '#1E3A5F',
  primaryLight: '#2a4e7f',
  primaryDark:  '#162d4a',
  accent:       '#3B82F6',
}

function hexToRgbChannels(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `${r} ${g} ${b}`
}

function lightenHex(hex: string, factor = 0.3): string {
  const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) + (255 - parseInt(hex.slice(1, 3), 16)) * factor))
  const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) + (255 - parseInt(hex.slice(3, 5), 16)) * factor))
  const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) + (255 - parseInt(hex.slice(5, 7), 16)) * factor))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function darkenHex(hex: string, factor = 0.18): string {
  const r = Math.round(parseInt(hex.slice(1, 3), 16) * (1 - factor))
  const g = Math.round(parseInt(hex.slice(3, 5), 16) * (1 - factor))
  const b = Math.round(parseInt(hex.slice(5, 7), 16) * (1 - factor))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function applyToDom(primary: string, accent: string): void {
  const root = document.documentElement
  const primaryLight = lightenHex(primary, 0.3)
  const primaryDark  = darkenHex(primary, 0.18)

  root.style.setProperty('--color-primary',           primary)
  root.style.setProperty('--color-primary-light',     primaryLight)
  root.style.setProperty('--color-primary-dark',      primaryDark)
  root.style.setProperty('--color-primary-rgb',       hexToRgbChannels(primary))
  root.style.setProperty('--color-primary-light-rgb', hexToRgbChannels(primaryLight))
  root.style.setProperty('--color-primary-dark-rgb',  hexToRgbChannels(primaryDark))
  root.style.setProperty('--color-accent',            accent)
  root.style.setProperty('--color-accent-rgb',        hexToRgbChannels(accent))
}

const STORAGE_KEY = 'branding_config'

// Re-apply persisted branding on page load before first render
const savedRaw = localStorage.getItem(STORAGE_KEY)
const saved = savedRaw ? (JSON.parse(savedRaw) as {
  primaryColor: string
  accentColor: string
  logoUrl: string | null
  displayName: string
}) : null

if (saved?.primaryColor && saved?.accentColor) {
  applyToDom(saved.primaryColor, saved.accentColor)
}

export const useBrandingStore = create<BrandingState>((set) => ({
  primaryColor: saved?.primaryColor ?? DEFAULTS.primary,
  accentColor:  saved?.accentColor  ?? DEFAULTS.accent,
  logoUrl:      saved?.logoUrl      ?? null,
  displayName:  saved?.displayName  ?? 'El Visualizador',

  applyBranding: (company) => {
    const primary     = company.primary_color ?? DEFAULTS.primary
    const accent      = company.accent_color  ?? DEFAULTS.accent
    const logoUrl     = company.logo_url      ?? null
    const displayName = company.name

    applyToDom(primary, accent)

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ primaryColor: primary, accentColor: accent, logoUrl, displayName }))
    set({ primaryColor: primary, accentColor: accent, logoUrl, displayName })
  },

  resetBranding: () => {
    const root = document.documentElement
    const props = [
      '--color-primary', '--color-primary-light', '--color-primary-dark',
      '--color-primary-rgb', '--color-primary-light-rgb', '--color-primary-dark-rgb',
      '--color-accent', '--color-accent-rgb',
    ]
    props.forEach((p) => root.style.removeProperty(p))
    localStorage.removeItem(STORAGE_KEY)
    set({
      primaryColor: DEFAULTS.primary,
      accentColor:  DEFAULTS.accent,
      logoUrl:      null,
      displayName:  'El Visualizador',
    })
  },
}))
