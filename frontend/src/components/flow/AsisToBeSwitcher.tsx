import type { FlowMode } from '@/hooks/useProcessFlow'
import { colors } from '@/styles/theme'

interface AsisToBeSwitcherProps {
  mode: FlowMode
  onToggle: (mode: FlowMode) => void
  showSplit?: boolean
  onToggleSplit?: () => void
}

export function AsisToBeSwitcher({ mode, onToggle, showSplit, onToggleSplit }: AsisToBeSwitcherProps) {
  const isTobe = mode === 'tobe'

  return (
    <div className="flex items-center gap-4">
      {/* Toggle pill */}
      <div className="flex items-center bg-surface-2 rounded-full p-1 gap-1">
        <button
          onClick={() => onToggle('asis')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-normal ${
            !isTobe
              ? 'bg-surface-0 shadow text-primary'
              : 'text-ink-tertiary hover:text-ink-secondary'
          }`}
        >
          Estado actual
        </button>
        <button
          onClick={() => onToggle('tobe')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-normal ${
            isTobe
              ? 'bg-primary shadow text-white'
              : 'text-ink-tertiary hover:text-ink-secondary'
          }`}
        >
          Estado objetivo
        </button>
      </div>

      {/* Split compare button */}
      {onToggleSplit && (
        <button
          onClick={onToggleSplit}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-normal hidden md:block ${
            showSplit
              ? 'bg-primary text-white border-primary shadow'
              : 'border-border text-ink-secondary hover:bg-surface-2'
          }`}
          title="Comparar AS-IS y TO-BE lado a lado"
        >
          ⊞ Comparar
        </button>
      )}

      {/* Leyenda rápida */}
      <div className="hidden lg:flex items-center gap-3 text-xs text-ink-tertiary">
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 inline-block rounded" style={{ background: colors.danger }} />
          Manual
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 inline-block rounded" style={{ background: colors.success }} />
          Automático
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 inline-block rounded border-t-2 border-dashed border-slate-300" />
          Latencia &gt;4h
        </span>
      </div>
    </div>
  )
}
