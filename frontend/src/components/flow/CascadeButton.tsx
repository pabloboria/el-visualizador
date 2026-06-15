import { motion } from 'framer-motion'
import type { ProcessFlowData } from '@/types'
import { useCostTicker } from '@/hooks/useCostTicker'

interface CascadeButtonProps {
  processData: ProcessFlowData
  isOpen: boolean
  onClick: () => void
}

function fmtLive(n: number): string {
  if (n < 10)   return `€${n.toFixed(2)}`
  if (n < 1000) return `€${n.toFixed(0)}`
  return `€${(n / 1000).toFixed(1)}K`
}

function fmtAnnual(n: number): string {
  if (n >= 1_000_000) return `€${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `€${Math.round(n / 1_000)}K`
  return `€${Math.round(n)}`
}

export function CascadeButton({ processData, isOpen, onClick }: CascadeButtonProps) {
  const humanCost = processData.steps.reduce((sum, step) =>
    sum + step.persons.reduce((s, p) =>
      s + Number(p.hourly_cost ?? 0) * Number(p.hours_week_on_step ?? 0) * 52, 0), 0)
  const errorCost  = Number(processData.annual_cost_errors ?? 0)
  const totalAnnual = humanCost + errorCost

  // Hook always called — useCostTicker(0) costs nothing when no financial data
  const { accumulated } = useCostTicker(totalAnnual)

  // ── Fallback: no financial data ─────────────────────────────────────────────
  if (totalAnnual === 0) {
    return (
      <button
        onClick={onClick}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-normal ${
          isOpen
            ? 'bg-red-500 text-white border-red-500 shadow-sm'
            : 'border-border text-ink-secondary hover:border-red-400 hover:text-red-500'
        }`}
      >
        Cascada
      </button>
    )
  }

  // ── Live bleeding widget ─────────────────────────────────────────────────────
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      className={`relative flex items-center gap-2 pl-2.5 pr-3.5 py-1.5 rounded-full border overflow-hidden transition-colors duration-200 ${
        isOpen
          ? 'bg-red-600 border-red-600 shadow-lg text-white'
          : 'bg-white border-red-200 text-red-700'
      }`}
      style={isOpen ? { boxShadow: '0 4px 16px rgba(220,38,38,0.35)' } : undefined}
    >
      {/* Pulsing glow fill — only when closed */}
      {!isOpen && (
        <motion.div
          className="absolute inset-0 rounded-full bg-red-50"
          animate={{ opacity: [0.2, 0.65, 0.2] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* Live ping dot */}
      <span className="relative flex h-2 w-2 shrink-0">
        <motion.span
          className={`absolute inline-flex h-full w-full rounded-full ${isOpen ? 'bg-red-300' : 'bg-red-400'}`}
          animate={{ scale: [1, 2.4, 1], opacity: [0.7, 0, 0.7] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${isOpen ? 'bg-red-200' : 'bg-red-500'}`}
        />
      </span>

      {/* Ticking amount */}
      <span
        className={`relative text-sm font-black tabular-nums leading-none ${
          isOpen ? 'text-white' : 'text-red-700'
        }`}
        style={{ letterSpacing: '-0.03em' }}
      >
        {fmtLive(accumulated)}
      </span>

      {/* Label: "perdido · €86K/año" */}
      <span
        className={`relative text-[10px] font-medium leading-tight whitespace-nowrap ${
          isOpen ? 'text-red-200' : 'text-red-400'
        }`}
      >
        perdido ·{' '}
        <span className={`font-black ${isOpen ? 'text-red-100' : 'text-red-600'}`}>
          {fmtAnnual(totalAnnual)}/año
        </span>
      </span>
    </motion.button>
  )
}
