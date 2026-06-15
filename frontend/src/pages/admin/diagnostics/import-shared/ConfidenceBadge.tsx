import type { ConfidenceLevel } from '@/types'

const CONFIG: Record<ConfidenceLevel, { label: string; className: string }> = {
  high: { label: 'Alta confianza', className: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  medium: { label: 'Verificar', className: 'bg-amber-50 text-amber-700 border border-amber-200' },
  low: { label: 'Baja confianza', className: 'bg-red-50 text-red-700 border border-red-200' },
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const { label, className } = CONFIG[level]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${className}`}>
      {label}
    </span>
  )
}
