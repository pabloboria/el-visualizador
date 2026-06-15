import { motion } from 'framer-motion'
import { useCountUp } from '@/hooks/useCountUp'
import { formatCurrency } from '@/utils/format'

interface KPICardProps {
  label: string
  value: number
  format?: 'currency' | 'number' | 'percent'
  equivalence?: string
  /** Color del accent: borde superior y valor numérico */
  color?: string
  /** Mantenido por compatibilidad — ya no se renderiza como emoji */
  icon?: React.ReactNode
  className?: string
  /** Delay para stagger en grids */
  delay?: number
}

export function KPICard({
  label,
  value,
  format = 'currency',
  equivalence,
  color = 'var(--color-primary)',
  className = '',
  delay = 0,
}: KPICardProps) {
  const animated = useCountUp(value)

  const formatted =
    format === 'currency'
      ? formatCurrency(animated)
      : format === 'percent'
      ? `${animated.toFixed(1)}%`
      : animated.toLocaleString('es-ES', { maximumFractionDigits: 1 })

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0, 0, 0.2, 1] }}
      className={`relative bg-surface-0 rounded-xl border border-border-subtle shadow-sm overflow-hidden pt-7 pb-6 px-5 ${className}`}
    >
      {/* Accent line — 3px coloreado por categoría semántica */}
      <div
        className="absolute top-0 left-0 right-0 h-[3px]"
        style={{ background: color }}
      />

      {/* Label row */}
      <div className="flex items-center gap-2 mb-3">
        <div className="w-1.5 h-1.5 rounded-xs flex-shrink-0" style={{ background: color }} />
        <p className="label">{label}</p>
      </div>

      {/* Valor — font-light para elegancia a gran tamaño */}
      <p
        className="text-4xl font-light tabular-nums leading-none"
        style={{ color, letterSpacing: '-0.03em' }}
      >
        {formatted}
      </p>

      {/* Equivalencia — metadata secundaria */}
      {equivalence && (
        <p className="mt-2 text-xs text-ink-tertiary">{equivalence}</p>
      )}
    </motion.div>
  )
}
