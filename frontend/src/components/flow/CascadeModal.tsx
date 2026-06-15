import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ProcessFlowData, ProcessStepRich } from '@/types'
import { formatCurrency } from '@/utils/format'
import { useCountUp } from '@/hooks/useCountUp'

interface CascadeModalProps {
  processData: ProcessFlowData
  onClose: () => void
}

function riskScore(step: ProcessStepRich): number {
  return (step.is_single_point_of_failure ? 3 : 0)
    + (step.is_bottleneck ? 2 : 0)
    + (step.is_error_prone ? 1 : 0)
}

function fmtK(n: number): string {
  if (n >= 1_000_000) return `€${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `€${Math.round(n / 1_000)}K`
  return `€${Math.round(n)}`
}

// ── Arrow separator ────────────────────────────────────────────────────────────
function Arrow({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-end mx-6 pb-4 shrink-0">
      {label && (
        <p className="text-[10px] text-red-400 font-bold mb-2 whitespace-nowrap tracking-wide">{label}</p>
      )}
      <svg width="44" height="14" viewBox="0 0 44 14" fill="none">
        <line x1="0" y1="7" x2="36" y2="7" stroke="#FCA5A5" strokeWidth="1.5" />
        <path d="M32 3 L42 7 L32 11" stroke="#FCA5A5" strokeWidth="1.5" strokeLinejoin="round" fill="none" />
      </svg>
    </div>
  )
}

// ── Cascade metric block ───────────────────────────────────────────────────────
function CascadeMetric({
  label, value, sub, red, delay,
}: {
  label: string; value: string; sub?: string; red?: boolean; delay: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: [0, 0, 0.2, 1] }}
      className="flex flex-col flex-1 min-w-[80px]"
    >
      <p className={`text-[9px] uppercase tracking-widest mb-2 font-semibold ${red ? 'text-red-400' : 'text-slate-400'}`}>
        {label}
      </p>
      <p
        className={`text-4xl font-light tabular-nums leading-none ${red ? 'text-red-500' : 'text-slate-800'}`}
        style={{ letterSpacing: '-0.04em' }}
      >
        {value}
      </p>
      {sub && <p className={`text-[10px] mt-1.5 ${red ? 'text-red-300' : 'text-slate-400'}`}>{sub}</p>}
    </motion.div>
  )
}

// ── Main modal ─────────────────────────────────────────────────────────────────
export function CascadeModal({ processData, onClose }: CascadeModalProps) {
  // Close on ESC
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Financial calculations
  const annualCostErrors = Number(processData.annual_cost_errors ?? 0)
  const errorRateMonthly = Number(processData.error_rate_monthly ?? 0)
  const avgErrorCost     = Number(processData.avg_error_cost ?? 0)
  const freqFactor       = processData.frequency === 'daily' ? 22
    : processData.frequency === 'weekly' ? 4.3 : 1
  const volumeMonthly    = Number(processData.volume_per_period ?? 0) * freqFactor
  const errorsMonthly    = volumeMonthly > 0 && errorRateMonthly > 0
    ? Math.round(volumeMonthly * errorRateMonthly / 100) : 0

  // Per-step costs
  const errorProneTotalMin = processData.steps
    .filter(s => s.is_error_prone)
    .reduce((sum, s) => sum + Number(s.avg_duration_minutes ?? 0), 0)

  const stepsWithData = processData.steps
    .map(step => {
      const humanCost = step.persons.reduce((sum, p) =>
        sum + Number(p.hourly_cost ?? 0) * Number(p.hours_week_on_step ?? 0) * 52, 0)
      const errorCost = step.is_error_prone && errorProneTotalMin > 0 && annualCostErrors > 0
        ? annualCostErrors * (Number(step.avg_duration_minutes ?? 0) / errorProneTotalMin) : 0
      const score = riskScore(step)
      return { step, humanCost, errorCost, total: humanCost + errorCost, score }
    })
    .filter(r => r.total > 0 || r.score > 0)
    .sort((a, b) => b.total - a.total || b.score - a.score)

  // SPOF persons
  const spofPersonMap = new Map<string, string[]>()
  processData.steps.forEach(step => {
    step.persons.forEach(p => {
      if (!p.is_only_person) return
      const name = p.person_name ?? p.person_role ?? '?'
      if (!spofPersonMap.has(name)) spofPersonMap.set(name, [])
      spofPersonMap.get(name)!.push(step.name)
    })
  })
  const spofPersons = Array.from(spofPersonMap.entries())

  const spofCount       = processData.steps.filter(s => s.is_single_point_of_failure).length
  const bottleneckCount = processData.steps.filter(s => s.is_bottleneck).length
  const errorCount      = processData.steps.filter(s => s.is_error_prone).length

  const totalHumanCost = stepsWithData.reduce((s, r) => s + r.humanCost, 0)
  const totalAnnual    = totalHumanCost + annualCostErrors
  const animatedTotal  = useCountUp(totalAnnual, 1800)

  const hasCascadeData = volumeMonthly > 0 || errorRateMonthly > 0 || annualCostErrors > 0

  return (
    <AnimatePresence>
      {/* Backdrop */}
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="fixed inset-0 z-50 flex items-center justify-center px-3 py-4"
        style={{ background: 'rgba(15,23,42,0.82)' }}
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      >
        {/* Modal card */}
        <motion.div
          key="modal"
          initial={{ opacity: 0, scale: 0.90, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', damping: 22, stiffness: 260 }}
          className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl bg-white"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ── HEADER dark gradient ────────────────────────────────────── */}
          <div
            className="shrink-0 px-8 py-5 flex items-start justify-between"
            style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)' }}
          >
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-slate-400 mb-1.5 font-semibold">
                Diagnóstico de Pérdidas Operativas
              </p>
              <h2 className="text-xl font-black text-white leading-tight">{processData.name}</h2>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors mt-0.5 shrink-0 text-sm"
            >
              ✕
            </button>
          </div>

          {/* ── HERO: total animado + KPI bubbles ──────────────────────── */}
          {totalAnnual > 0 && (
            <div
              className="shrink-0 px-8 py-7 flex items-center gap-8 border-b border-red-100"
              style={{ background: 'linear-gradient(135deg, #FFF1F2 0%, #FFF8F8 60%, #FFFBFF 100%)' }}
            >
              <div className="flex-1 min-w-0">
                <p className="text-[10px] uppercase tracking-[0.2em] text-red-400 mb-2 font-bold">
                  Impacto económico total / año
                </p>
                <motion.p
                  className="text-6xl font-black tabular-nums leading-none"
                  style={{ color: '#DC2626', letterSpacing: '-0.05em' }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.15 }}
                >
                  {formatCurrency(animatedTotal)}
                </motion.p>
                <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">
                  Coste humano directo + pérdidas estimadas por errores operativos
                </p>
              </div>

              {/* KPI pill counters */}
              <div className="flex gap-2.5 shrink-0 flex-wrap justify-end">
                {spofCount > 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.35 }}
                    className="flex flex-col items-center bg-red-600 text-white rounded-2xl px-4 py-3.5 min-w-[72px] shadow-lg shadow-red-200"
                  >
                    <span className="text-3xl font-black leading-none">{spofCount}</span>
                    <span className="text-[8.5px] font-bold tracking-wide mt-1.5 text-red-200 text-center leading-tight">
                      PUNTOS<br />ÚNICOS
                    </span>
                  </motion.div>
                )}
                {bottleneckCount > 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.45 }}
                    className="flex flex-col items-center bg-amber-500 text-white rounded-2xl px-4 py-3.5 min-w-[72px] shadow-lg shadow-amber-200"
                  >
                    <span className="text-3xl font-black leading-none">{bottleneckCount}</span>
                    <span className="text-[8.5px] font-bold tracking-wide mt-1.5 text-amber-100 text-center leading-tight">
                      CUELLOS<br />BOT.
                    </span>
                  </motion.div>
                )}
                {errorCount > 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.55 }}
                    className="flex flex-col items-center bg-yellow-500 text-white rounded-2xl px-4 py-3.5 min-w-[72px] shadow-lg shadow-yellow-200"
                  >
                    <span className="text-3xl font-black leading-none">{errorCount}</span>
                    <span className="text-[8.5px] font-bold tracking-wide mt-1.5 text-yellow-100 text-center leading-tight">
                      PROP.<br />ERROR
                    </span>
                  </motion.div>
                )}
              </div>
            </div>
          )}

          {/* ── SCROLLABLE BODY ─────────────────────────────────────────── */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">

            {/* Cascade chain */}
            {hasCascadeData && (
              <div className="px-8 py-7">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-5 font-semibold">
                  Cascada de errores operativos
                </p>
                <div className="flex items-end w-full justify-between">
                  {volumeMonthly > 0 && (
                    <>
                      <CascadeMetric
                        label="Volumen"
                        value={Math.round(volumeMonthly).toLocaleString()}
                        sub="operaciones / mes"
                        delay={0.15}
                      />
                      {errorRateMonthly > 0 && (
                        <Arrow label={`${errorRateMonthly}% error`} />
                      )}
                    </>
                  )}
                  {errorsMonthly > 0 && (
                    <>
                      <CascadeMetric
                        label="Errores / mes"
                        value={errorsMonthly.toLocaleString()}
                        sub="identificados"
                        red
                        delay={0.3}
                      />
                      {avgErrorCost > 0 && (
                        <Arrow label={`${formatCurrency(avgErrorCost)}/error`} />
                      )}
                    </>
                  )}
                  {/* Solo tasa sin volumen */}
                  {volumeMonthly === 0 && errorRateMonthly > 0 && (
                    <>
                      <CascadeMetric
                        label="Tasa de error"
                        value={`${errorRateMonthly}%`}
                        sub="mensual"
                        delay={0.15}
                      />
                      <Arrow />
                    </>
                  )}
                  {annualCostErrors > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5, duration: 0.35, ease: [0, 0, 0.2, 1] }}
                      className="flex items-start gap-3"
                    >
                      <div className="w-0.5 self-stretch bg-red-400 rounded-full shrink-0 mt-1" style={{ minHeight: 56 }} />
                      <div>
                        <p className="text-[9px] uppercase tracking-widest text-red-400 mb-2 font-semibold">
                          Coste anual
                        </p>
                        <p
                          className="text-4xl font-light tabular-nums text-red-500 leading-none"
                          style={{ letterSpacing: '-0.04em' }}
                        >
                          {formatCurrency(annualCostErrors)}
                        </p>
                        <p className="text-[10px] text-red-300 mt-1.5">quemados / año</p>
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>
            )}

            {/* Steps cost breakdown */}
            {stepsWithData.length > 0 && (
              <div className="px-8 py-7">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-4 font-semibold">
                  Coste por paso del proceso
                </p>
                <div className="space-y-1.5">
                  {stepsWithData.map(({ step, humanCost, errorCost, total }, i) => (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.08 + i * 0.045, duration: 0.28 }}
                      className="flex items-center gap-4 px-4 py-3 rounded-xl hover:bg-slate-50 transition-colors group"
                    >
                      {/* Step name + risk tags */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-semibold text-slate-700 break-words">{step.name}</p>
                          {step.is_single_point_of_failure && (
                            <span className="text-[8px] px-1.5 py-0.5 rounded-sm bg-red-100 text-red-600 font-bold border border-red-100 leading-none shrink-0">
                              SPOF
                            </span>
                          )}
                          {step.is_bottleneck && (
                            <span className="text-[8px] px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-700 font-bold border border-amber-100 leading-none shrink-0">
                              CUELLO
                            </span>
                          )}
                          {step.is_error_prone && (
                            <span className="text-[8px] px-1.5 py-0.5 rounded-sm bg-yellow-100 text-yellow-700 font-bold border border-yellow-100 leading-none shrink-0">
                              ERRORES
                            </span>
                          )}
                        </div>
                        {step.persons.length > 0 && (
                          <p className="text-[10px] text-slate-400 mt-0.5 break-words">
                            {step.persons.map(p => p.person_name ?? p.person_role).join(' · ')}
                          </p>
                        )}
                      </div>

                      {/* Cost columns */}
                      <div className="flex items-center gap-6 shrink-0">
                        {humanCost > 0 && (
                          <div className="text-right">
                            <p className="text-[9px] text-slate-400 mb-0.5">Coste humano</p>
                            <p className="text-sm font-semibold text-slate-600 tabular-nums">{fmtK(humanCost)}</p>
                          </div>
                        )}
                        {errorCost > 0 && (
                          <div className="text-right">
                            <p className="text-[9px] text-red-400 mb-0.5">Por errores</p>
                            <p className="text-sm font-bold text-red-600 tabular-nums">{fmtK(errorCost)}</p>
                          </div>
                        )}
                        <div className="text-right min-w-[68px]">
                          <p className="text-[9px] text-slate-400 mb-0.5">Total / año</p>
                          <p className="text-sm font-black text-slate-800 tabular-nums">{fmtK(total)}</p>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* SPOF persons */}
            {spofPersons.length > 0 && (
              <div className="px-8 py-7">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-4 font-semibold">
                  Personas Críticas — Punto único de fallo
                </p>
                <div className="flex flex-col gap-2.5">
                  {spofPersons.map(([name, stepNames], i) => (
                    <motion.div
                      key={name}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 + i * 0.06 }}
                      className="flex items-center gap-4 p-4 bg-red-50 border border-red-100 rounded-xl"
                    >
                      <div className="w-11 h-11 rounded-full bg-red-600 flex items-center justify-center shrink-0 shadow-md shadow-red-200">
                        <span className="text-white text-sm font-black">{name[0].toUpperCase()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{name}</p>
                        <p className="text-xs text-red-500 mt-0.5 leading-relaxed">
                          {stepNames.length === 1
                            ? `Única persona que puede ejecutar: "${stepNames[0]}"`
                            : `Única persona en ${stepNames.length} pasos: ${stepNames.join(', ')}`}
                        </p>
                      </div>
                      <span className="text-[9px] font-black px-3 py-1.5 rounded-full bg-red-600 text-white tracking-wider shrink-0 shadow-sm">
                        ÚNICO
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty state */}
            {!hasCascadeData && stepsWithData.length === 0 && spofPersons.length === 0 && (
              <div className="px-8 py-16 text-center">
                <p className="text-2xl mb-3">✓</p>
                <p className="text-sm font-semibold text-slate-600">Sin pérdidas detectadas</p>
                <p className="text-xs text-slate-400 mt-1">No hay datos financieros configurados para este proceso</p>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
