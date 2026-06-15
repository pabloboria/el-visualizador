import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useCostTicker } from '@/hooks/useCostTicker'
import { formatCurrency } from '@/utils/format'

function fmt(value: number): string {
  return formatCurrency(value, 2)
}

interface Props {
  annualCost: number
}

export function CostTicker({ annualCost }: Props) {
  const [expanded, setExpanded] = useState(false)
  const { accumulated, elapsed, costPerSecond } = useCostTicker(annualCost)

  const perMinute = costPerSecond * 60
  const minutes   = Math.floor(elapsed / 60)
  const seconds   = Math.floor(elapsed % 60)
  const timeLabel = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`

  return (
    <motion.div
      className="w-full"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.2, duration: 0.4, ease: [0, 0, 0.2, 1] }}
    >
      <AnimatePresence mode="wait">
        {!expanded ? (
          /* ── Compact pill ─────────────────────────────────────────────── */
          <motion.button
            key="pill"
            onClick={() => setExpanded(true)}
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ duration: 0.18 }}
            className="flex items-center gap-2 bg-white/[0.12] text-white rounded-xl px-3 py-2.5 cursor-pointer border-none text-sm font-semibold w-full"
          >
            {/* pulse-dot keyframe defined in globals.css */}
            <span
              className="w-2 h-2 rounded-full bg-red-400 shrink-0"
              style={{ animation: 'pulse-dot 1.4s ease-in-out infinite' }}
            />
            <span className="tabular-nums tracking-tight">{fmt(accumulated)}</span>
            <span className="text-white/55 text-[11px] font-normal">esta reunión</span>
          </motion.button>
        ) : (
          /* ── Expanded card ────────────────────────────────────────────── */
          <motion.div
            key="card"
            initial={{ opacity: 0, scale: 0.93, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: 10 }}
            transition={{ duration: 0.22, ease: [0, 0, 0.2, 1] }}
            className="bg-white/[0.12] text-white rounded-xl p-4 w-full"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-red-400 shrink-0"
                  style={{ animation: 'pulse-dot 1.4s ease-in-out infinite' }}
                />
                <span className="label text-white/50">Coste esta reunión</span>
              </div>
              <button
                onClick={() => setExpanded(false)}
                className="text-white/35 hover:text-white/70 transition-fast text-lg leading-none p-0 bg-transparent border-none cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Main number */}
            <p className="text-4xl font-light tabular-nums tracking-tight m-0 leading-none">
              {fmt(accumulated)}
            </p>
            <p className="text-[11px] text-white/45 tabular-nums mt-1 mb-4">
              {timeLabel} · {fmt(perMinute)}/min
            </p>

            {/* Footer: annual ref */}
            <div className="border-t border-white/[0.08] pt-3">
              <p className="label text-white/35 m-0 mb-0.5">Ineficiencia anual total</p>
              <p className="text-sm text-white/70 tabular-nums font-semibold m-0">
                {formatCurrency(Math.round(annualCost))}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
