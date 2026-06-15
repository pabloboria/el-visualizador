import { motion, AnimatePresence } from 'framer-motion'
import { useCountUp } from '@/hooks/useCountUp'
import { formatCurrency } from '@/utils/format'
import { colors } from '@/styles/theme'

export type ViewMode = 'asis' | 'tobe' | 'compare'

interface ViewModeSwitcherProps {
  mode: ViewMode
  onChange: (mode: ViewMode) => void
  annualSaving?: number
}

export function ViewModeSwitcher({ mode, onChange, annualSaving = 0 }: ViewModeSwitcherProps) {
  const animatedSaving = useCountUp(mode === 'tobe' ? annualSaving : 0, 1200)

  return (
    <div className="flex items-center gap-3">
      {/* Toggle pill — 3 opciones */}
      <div className="flex items-center bg-surface-2 rounded-full p-0.5 gap-0.5 border border-border-subtle">
        <button
          onClick={() => onChange('asis')}
          className={`px-3 py-1 rounded-full text-xs font-bold transition-normal ${
            mode === 'asis'
              ? 'bg-slate-700 text-white shadow-sm'
              : 'text-ink-tertiary hover:text-ink-secondary'
          }`}
        >
          Antes
        </button>
        <button
          onClick={() => onChange('tobe')}
          className={`px-3 py-1 rounded-full text-xs font-bold transition-normal ${
            mode === 'tobe'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-ink-tertiary hover:text-ink-secondary'
          }`}
        >
          Ahora
        </button>
        <button
          onClick={() => onChange('compare')}
          className={`px-3 py-1 rounded-full text-xs font-bold transition-normal ${
            mode === 'compare'
              ? 'bg-primary text-white shadow-sm'
              : 'text-ink-tertiary hover:text-ink-secondary'
          }`}
        >
          Comparativa
        </button>
      </div>

      {/* Ahorro animado — solo en TO-BE */}
      <AnimatePresence>
        {mode === 'tobe' && annualSaving > 0 && (
          <motion.div
            key="saving"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.3, ease: [0, 0, 0.2, 1] }}
            className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1"
          >
            <span className="text-xs text-emerald-600">Ahorro:</span>
            <span className="text-sm font-semibold tabular-nums" style={{ color: colors.success }}>
              {formatCurrency(animatedSaving)}/año
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
