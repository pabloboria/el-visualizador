import { motion } from 'framer-motion'
import type { ProcessStepRich } from '@/types'

interface RiskCascadePanelProps {
  steps: ProcessStepRich[]
  onStepFocus: (id: string) => void
  onClose: () => void
}

function riskScore(step: ProcessStepRich): number {
  return (step.is_single_point_of_failure ? 3 : 0)
    + (step.is_bottleneck ? 2 : 0)
    + (step.is_error_prone ? 1 : 0)
}

export function RiskCascadePanel({ steps, onStepFocus, onClose }: RiskCascadePanelProps) {
  // KPI counts
  const spofCount       = steps.filter(s => s.is_single_point_of_failure).length
  const bottleneckCount = steps.filter(s => s.is_bottleneck).length
  const errorCount      = steps.filter(s => s.is_error_prone).length

  // SPOF persons: derived from steps[*].persons[*].is_only_person
  const spofPersonMap = new Map<string, string[]>()
  steps.forEach(step => {
    step.persons.forEach(p => {
      if (!p.is_only_person) return
      const name = p.person_name ?? p.person_role ?? 'Sin nombre'
      if (!spofPersonMap.has(name)) spofPersonMap.set(name, [])
      spofPersonMap.get(name)!.push(step.name)
    })
  })
  const spofPersons = Array.from(spofPersonMap.entries())

  // Cascade list — steps with any risk, sorted by score desc
  const riskSteps = [...steps]
    .map(s => ({ step: s, score: riskScore(s) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)

  const totalRisks = riskSteps.length

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="w-80 shrink-0 border-l border-border-subtle bg-surface-0 flex flex-col overflow-hidden"
    >
      {/* ── Header ── */}
      <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between shrink-0 bg-surface-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black text-ink tracking-tight uppercase">Diagnóstico de Riesgos</span>
          {totalRisks > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 leading-none">
              {totalRisks}
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-full flex items-center justify-center text-ink-tertiary hover:bg-surface-2 hover:text-ink transition-normal text-xs"
        >
          ✕
        </button>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-3 gap-2 px-3 py-3 border-b border-border-subtle shrink-0 bg-surface-1/40">
        <div className="flex flex-col items-center p-2.5 rounded-xl bg-red-50 border border-red-100">
          <span className="text-2xl font-black text-red-600 leading-none">{spofCount}</span>
          <span className="text-[8.5px] text-red-500 font-bold tracking-wide leading-tight text-center mt-1">
            PUNTOS<br />ÚNICOS
          </span>
        </div>
        <div className="flex flex-col items-center p-2.5 rounded-xl bg-amber-50 border border-amber-100">
          <span className="text-2xl font-black text-amber-600 leading-none">{bottleneckCount}</span>
          <span className="text-[8.5px] text-amber-600 font-bold tracking-wide leading-tight text-center mt-1">
            CUELLOS<br />BOT.
          </span>
        </div>
        <div className="flex flex-col items-center p-2.5 rounded-xl bg-yellow-50 border border-yellow-100">
          <span className="text-2xl font-black text-yellow-600 leading-none">{errorCount}</span>
          <span className="text-[8.5px] text-yellow-600 font-bold tracking-wide leading-tight text-center mt-1">
            PROP.<br />ERROR
          </span>
        </div>
      </div>

      {/* ── SPOF Persons ── */}
      {spofPersons.length > 0 && (
        <div className="px-3 py-2.5 border-b border-border-subtle shrink-0 bg-surface-0">
          <p className="text-[9px] uppercase tracking-widest text-slate-400 mb-2 font-semibold">
            Personas Críticas (SPOF)
          </p>
          <div className="flex flex-col gap-1.5">
            {spofPersons.map(([name, stepNames]) => (
              <div key={name} className="flex items-center gap-2.5">
                {/* Avatar */}
                <div className="w-7 h-7 rounded-full bg-red-100 border border-red-200 flex items-center justify-center shrink-0">
                  <span className="text-[11px] font-black text-red-600">
                    {name[0].toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold text-ink break-words">{name}</p>
                  <p className="text-[9.5px] text-ink-tertiary leading-tight">
                    {stepNames.length === 1
                      ? '1 paso crítico'
                      : `${stepNames.length} pasos críticos`}
                  </p>
                </div>
                <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 leading-none">
                  ÚNICO
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Cascade list ── */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 flex items-center justify-between shrink-0 sticky top-0 bg-surface-0 border-b border-border-subtle/60 z-10">
          <p className="text-[9px] uppercase tracking-widest text-slate-400 font-semibold">
            Cascada de Impacto
          </p>
          {totalRisks > 0 && (
            <span className="text-[9px] text-ink-tertiary">{totalRisks} riesgos</span>
          )}
        </div>

        {totalRisks === 0 ? (
          <p className="text-xs text-ink-tertiary text-center py-8 px-4">
            Sin riesgos detectados en este proceso
          </p>
        ) : (
          riskSteps.map(({ step, score }, i) => {
            const scoreBg = score >= 5 ? 'bg-red-600 text-white'
              : score >= 3 ? 'bg-red-500 text-white'
              : score === 2 ? 'bg-amber-500 text-white'
              : 'bg-yellow-400 text-yellow-900'

            return (
              <button
                key={step.id}
                onClick={() => onStepFocus(step.id)}
                className="w-full px-3 py-3 flex items-start gap-2.5 hover:bg-surface-2 transition-normal text-left group border-b border-border-subtle/50 last:border-0"
                style={{ animationDelay: `${i * 30}ms` }}
              >
                {/* Score badge */}
                <span
                  className={`shrink-0 mt-0.5 min-w-[22px] h-[22px] rounded-full flex items-center justify-center text-[10px] font-black leading-none ${scoreBg}`}
                >
                  {score}
                </span>

                <div className="flex-1 min-w-0">
                  {/* Step name */}
                  <p className="text-[11.5px] font-semibold text-ink break-words group-hover:text-primary transition-colors leading-tight">
                    {step.name}
                  </p>

                  {/* Risk tags */}
                  <div className="flex flex-wrap gap-1 mt-1">
                    {step.is_single_point_of_failure && (
                      <span className="text-[8.5px] px-1.5 py-0.5 rounded-sm bg-red-50 text-red-600 font-bold leading-none border border-red-100">
                        SPOF
                      </span>
                    )}
                    {step.is_bottleneck && (
                      <span className="text-[8.5px] px-1.5 py-0.5 rounded-sm bg-amber-50 text-amber-700 font-bold leading-none border border-amber-100">
                        CUELLO
                      </span>
                    )}
                    {step.is_error_prone && (
                      <span className="text-[8.5px] px-1.5 py-0.5 rounded-sm bg-yellow-50 text-yellow-700 font-bold leading-none border border-yellow-100">
                        ERROR
                      </span>
                    )}
                  </div>

                  {/* Description */}
                  {'description' in step && step.description && (
                    <p className="text-[10px] text-ink-tertiary mt-1.5 leading-snug line-clamp-2">
                      {step.description as string}
                    </p>
                  )}

                  {/* TO-BE resolution */}
                  {(step.to_be_is_automated || step.to_be_is_eliminated) && (
                    <p className={`text-[9.5px] mt-1.5 font-semibold ${
                      step.to_be_is_eliminated ? 'text-slate-400' : 'text-emerald-600'
                    }`}>
                      {step.to_be_is_eliminated ? '→ Se elimina' : '→ Se automatiza'}
                    </p>
                  )}
                </div>

                {/* Focus icon */}
                <span className="shrink-0 text-ink-tertiary group-hover:text-primary transition-colors text-sm mt-0.5 opacity-0 group-hover:opacity-100">
                  ⌖
                </span>
              </button>
            )
          })
        )}
      </div>
    </motion.div>
  )
}
