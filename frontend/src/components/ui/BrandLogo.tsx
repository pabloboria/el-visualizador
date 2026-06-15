import { useBrandingStore } from '@/store/brandingStore'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  /** on-dark: badge uses white/translucent bg (for use on primary-colored backgrounds) */
  variant?: 'default' | 'on-dark'
  className?: string
}

const SIZE_CLASSES: Record<string, string> = {
  sm: 'w-7 h-7 rounded-lg text-xs',
  md: 'w-10 h-10 rounded-xl text-base',
  lg: 'w-16 h-16 rounded-2xl text-2xl',
}

export function BrandLogo({ size = 'md', variant = 'default', className = '' }: BrandLogoProps) {
  const { logoUrl, displayName } = useBrandingStore()
  const initial = (displayName?.[0] ?? 'V').toUpperCase()

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={displayName}
        className={`${SIZE_CLASSES[size]} object-contain ${className}`}
      />
    )
  }

  const bgClass = variant === 'on-dark'
    ? 'bg-white/[0.15]'
    : 'bg-primary'

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${bgClass} flex items-center justify-center text-white font-bold shrink-0 ${className}`}
    >
      {initial}
    </div>
  )
}
