import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ProcessFlowData, ProcessStepRich } from '@/types'
import type { FlowMode } from '@/hooks/useProcessFlow'
import { formatCurrency, formatHours } from '@/utils/format'
import { Badge } from '@/components/ui/Badge'
import { InfoTooltip } from '@/components/ui/InfoTooltip'
import { AppIcon } from '@/components/flow/nodes/AppIcon'
import { colors } from '@/styles/theme'

interface NodeDetailPanelProps {
  step: ProcessStepRich
  mode: FlowMode
  onClose: () => void
  processData?: ProcessFlowData | null
}

const METHOD_CONFIG: Record<string, { label: string; bg: string; text: string; icon: string }> = {
  api:        { label: 'API',          bg: '#DCFCE7', text: '#16A34A', icon: '' },
  automatic:  { label: 'Automático',   bg: '#DCFCE7', text: '#16A34A', icon: '' },
  copy_paste: { label: 'Copiar-pegar', bg: '#FEE2E2', text: '#DC2626', icon: '' },
  email:      { label: 'Email',        bg: '#FFEDD5', text: '#EA580C', icon: '' },
  verbal:     { label: 'Verbal',       bg: '#FEF9C3', text: '#CA8A04', icon: '' },
}
const RISK_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
  high:   { bg: '#FEE2E2', text: '#DC2626', label: 'Alto' },
  medium: { bg: '#FFEDD5', text: '#EA580C', label: 'Medio' },
  low:    { bg: '#DCFCE7', text: '#16A34A', label: 'Bajo' },
}

// ── Sección con título ──────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="px-6 py-5 border-b border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">{title}</p>
      {children}
    </div>
  )
}

export function NodeDetailPanel({ step, mode, onClose, processData }: NodeDetailPanelProps) {
  const duration     = mode === 'tobe' ? (step.to_be_duration_minutes ?? step.avg_duration_minutes) : step.avg_duration_minutes
  const description  = mode === 'tobe' ? (step.to_be_description ?? step.description) : step.description
  const isEliminated = mode === 'tobe' && step.to_be_is_eliminated
  const isAutomated  = mode === 'tobe' && step.to_be_is_automated

  // ── Cálculos financieros ────────────────────────────────────────────────
  const annualCostErrors  = Number(processData?.annual_cost_errors ?? 0)
  const errorRateMonthly  = Number(processData?.error_rate_monthly ?? 0)
  const avgErrorCost      = Number(processData?.avg_error_cost ?? 0)
  const freqFactor        = processData?.frequency === 'daily' ? 22
    : processData?.frequency === 'weekly' ? 4.3 : 1
  const volumeMonthly     = Number(processData?.volume_per_period ?? 0) * freqFactor
  const errorProneTotalMin = (processData?.steps ?? [])
    .filter(s => s.is_error_prone)
    .reduce((sum, s) => sum + Number(s.avg_duration_minutes ?? 0), 0)
  const totalHrsCost    = step.persons.reduce((acc, p) =>
    acc + Number(p.hours_week_on_step ?? 0) * Number(p.hourly_cost ?? 0) * 52, 0)
  const errorCostAnnual = (step.is_error_prone && errorProneTotalMin > 0 && annualCostErrors > 0)
    ? annualCostErrors * (Number(step.avg_duration_minutes ?? 0) / errorProneTotalMin) : 0
  const errorsMonthly   = volumeMonthly > 0 && errorRateMonthly > 0
    ? Math.round(volumeMonthly * errorRateMonthly / 100) : 0
  const hasFinancialData = totalHrsCost > 0 || errorCostAnnual > 0

  // ── Flujos de datos ─────────────────────────────────────────────────────
  const flows    = processData?.data_flows ?? []
  const incoming = flows.filter(f => f.to_step_id === step.id)
  const outgoing = flows.filter(f => f.from_step_id === step.id)
  const getStepName = (id: string | null) =>
    processData?.steps.find(s => s.id === id)?.name ?? '—'

  // ── Colores de acento según estado ──────────────────────────────────────
  const accentColor = isEliminated              ? '#94A3B8'
    : isAutomated                               ? colors.success
    : step.is_bottleneck || step.is_error_prone ? colors.danger
    : step.is_single_point_of_failure           ? colors.warning
    : '#1E3A5F'

  // Cerrar con ESC
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <AnimatePresence>
      {/* Backdrop */}
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6"
        style={{ background: 'rgba(15,23,42,0.78)' }}
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      >
      {/* Modal card */}
      <motion.div
        key="modal"
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', damping: 24, stiffness: 280 }}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header oscuro — siempre visible ──────────────────────── */}
        <div
          className="relative px-6 pt-6 pb-5 shrink-0"
          style={{ background: 'linear-gradient(135deg, #0f1f38 0%, #1a2f50 100%)' }}
        >
          {/* Barra de acento */}
          <div
            className="absolute left-0 top-5 bottom-4 w-[3px] rounded-r-full"
            style={{ background: accentColor }}
          />

          {/* Tipo + cerrar */}
          <div className="flex items-center justify-between mb-2">
            <p className="text-white/40 text-[10px] uppercase tracking-[0.18em] font-semibold">
              {step.is_decision_point ? 'Punto de decisión' : mode === 'asis' ? 'Estado actual' : 'Estado objetivo'}
            </p>
            <button
              onClick={onClose}
              className="w-6 h-6 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-colors text-sm"
            >
              ✕
            </button>
          </div>

          {/* Nombre */}
          <h3 className={`font-bold text-white text-lg leading-snug ${isEliminated ? 'line-through opacity-50' : ''}`}>
            {step.name}
          </h3>
          {description && (
            <p className="text-white/45 text-xs leading-relaxed mt-1.5">{description}</p>
          )}

          {/* Badges de estado */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {isEliminated   && <Badge variant="neutral">Paso eliminado</Badge>}
            {isAutomated    && <Badge variant="success">Automatizado</Badge>}
            {step.is_bottleneck && (
              <div className="flex items-center gap-1">
                <Badge variant="danger">Cuello de botella</Badge>
                <InfoTooltip text="Este paso acumula trabajo más rápido del que lo procesa." />
              </div>
            )}
            {step.is_error_prone && <Badge variant="danger">Propenso a errores</Badge>}
            {step.is_single_point_of_failure && (
              <div className="flex items-center gap-1">
                <Badge variant="warning">SPOF</Badge>
                <InfoTooltip text="Si este paso falla, todo el proceso se detiene." />
              </div>
            )}
            {step.is_decision_point && <Badge variant="info">◇ Decisión</Badge>}
          </div>
        </div>

        {/* ── Cuerpo scrollable ─────────────────────────────────────── */}
        <div
          className="flex-1 overflow-y-auto min-h-0 bg-white"
          style={{ scrollbarWidth: 'thin', scrollbarColor: '#CBD5E1 transparent' }}
        >

          {/* Tiempo */}
          <Section title="Tiempo">
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white rounded-xl p-3 border border-slate-100">
                <p className="text-[10px] text-slate-400 mb-1">{mode === 'tobe' ? 'Duración nueva' : 'Duración'}</p>
                <p className={`text-sm font-bold ${
                  mode === 'tobe' && step.to_be_duration_minutes != null && step.avg_duration_minutes != null
                  && Number(step.to_be_duration_minutes) < Number(step.avg_duration_minutes)
                    ? 'text-emerald-600' : 'text-slate-700'
                }`}>
                  {duration != null ? formatHours(Number(duration) / 60) : '—'}
                </p>
              </div>
              {step.wait_time_minutes != null && (
                <div className="bg-amber-50 rounded-xl p-3 border border-amber-100">
                  <p className="text-[10px] text-amber-500 mb-1">Espera</p>
                  <p className="text-sm font-bold text-amber-600">{formatHours(Number(step.wait_time_minutes) / 60)}</p>
                </div>
              )}
              {mode === 'tobe' && step.avg_duration_minutes != null && step.to_be_duration_minutes != null && (
                <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-100 col-span-2">
                  <p className="text-[10px] text-emerald-500 mb-1">Mejora</p>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-slate-400 line-through text-xs">{formatHours(Number(step.avg_duration_minutes) / 60)}</span>
                    <span className="text-slate-400 text-xs">→</span>
                    <span className="font-bold text-emerald-600">{formatHours(Number(step.to_be_duration_minutes) / 60)}</span>
                  </div>
                </div>
              )}
            </div>
          </Section>

          {/* Personas */}
          {step.persons.length > 0 && (
            <Section title="Personas">
              <div className="space-y-2">
                {step.persons.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 bg-white rounded-xl px-3 py-2.5 border border-slate-100">
                    <div className="w-7 h-7 rounded-full bg-[#1E3A5F] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                      {(p.person_name ?? p.person_role ?? '?')[0].toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-700">
                        {p.person_name ?? p.person_role}
                        {p.is_only_person && (
                          <span className="ml-1.5 text-[8px] font-bold bg-amber-100 text-amber-600 px-1.5 py-px rounded">ÚNICO</span>
                        )}
                      </p>
                      {p.person_role && p.person_name && (
                        <p className="text-[10px] text-slate-400 mt-0.5">{p.person_role}</p>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 shrink-0 font-medium">{p.hours_week_on_step ?? '?'}h/sem</p>
                  </div>
                ))}
              </div>
              {step.is_single_point_of_failure && step.persons.some(p => p.is_only_person) && (
                <div className="mt-2 bg-amber-50 border border-amber-100 rounded-xl p-3">
                  <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wide mb-1">Punto único de fallo</p>
                  {step.persons.filter(p => p.is_only_person).map(p => (
                    <p key={p.id} className="text-xs text-amber-700">
                      Solo <strong>{p.person_name ?? p.person_role}</strong> sabe ejecutar este paso.
                    </p>
                  ))}
                </div>
              )}
            </Section>
          )}

          {/* Impacto económico */}
          {hasFinancialData && !isEliminated && (
            <Section title="Impacto Económico">
              <div className="space-y-2">
                {totalHrsCost > 0 && (
                  <div className="bg-white rounded-xl p-3 border border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1">
                        <p className="text-[10px] text-slate-400 uppercase tracking-wide">Coste humano</p>
                        <InfoTooltip text="Horas del equipo × tarifa × 52 semanas." side="left" />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {step.persons.reduce((s, p) => s + Number(p.hours_week_on_step ?? 0), 0)}h/sem
                      </p>
                    </div>
                    <p className="text-xl font-black text-slate-700">{formatCurrency(totalHrsCost)}</p>
                  </div>
                )}
                {step.is_error_prone && annualCostErrors > 0 && (
                  <div className="bg-red-50 border border-red-100 rounded-xl p-3">
                    <p className="text-[10px] text-red-500 uppercase tracking-wide font-bold mb-2">Fuga por errores</p>
                    <p className="text-xl font-black text-red-600">
                      {formatCurrency(errorCostAnnual)}<span className="text-xs font-normal text-red-400">/año</span>
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1">
                      {errorRateMonthly > 0 && (
                        <><span className="text-[10px] text-red-300">Tasa error</span>
                        <span className="text-[10px] text-red-600 font-semibold col-span-2">{errorRateMonthly}%</span></>
                      )}
                      {errorsMonthly > 0 && (
                        <><span className="text-[10px] text-red-300">Errores/mes</span>
                        <span className="text-[10px] text-red-600 font-semibold col-span-2">≈{errorsMonthly.toLocaleString()}</span></>
                      )}
                      {avgErrorCost > 0 && (
                        <><span className="text-[10px] text-red-300">Por error</span>
                        <span className="text-[10px] text-red-600 font-semibold col-span-2">{formatCurrency(avgErrorCost)}</span></>
                      )}
                    </div>
                  </div>
                )}
                {totalHrsCost > 0 && errorCostAnnual > 0 && (
                  <div className="flex justify-between items-center bg-white rounded-xl px-4 py-2.5 border border-red-100">
                    <span className="text-xs text-slate-400 font-medium">Total anual</span>
                    <span className="text-base font-black text-red-600">{formatCurrency(totalHrsCost + errorCostAnnual)}</span>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* ── Datos del paso: entradas y salidas ──────────────────── */}
          {(() => {
            const inputEntries  = step.input_data  ? Object.entries(step.input_data)  : []
            const outputEntries = step.output_data ? Object.entries(step.output_data) : []
            if (inputEntries.length === 0 && outputEntries.length === 0) return null
            const renderVal = (v: unknown) => {
              if (v === null || v === undefined) return '—'
              if (typeof v === 'object') return JSON.stringify(v)
              return String(v)
            }
            return (
              <Section title="Datos del Paso">
                <div className="grid grid-cols-2 gap-3">
                  {inputEntries.length > 0 && (
                    <div>
                      <p className="text-[9px] font-bold text-blue-400 uppercase tracking-widest mb-2">↘ Datos de entrada</p>
                      <div className="space-y-1">
                        {inputEntries.map(([k, v]) => (
                          <div key={k} className="flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-lg px-2.5 py-1.5">
                            <span className="text-[10px] font-semibold text-blue-700 min-w-0 break-words">{k}</span>
                            {renderVal(v) !== '—' && (
                              <span className="text-[10px] text-blue-500 shrink-0 max-w-[100px] break-words">{renderVal(v)}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {outputEntries.length > 0 && (
                    <div>
                      <p className="text-[9px] font-bold text-emerald-400 uppercase tracking-widest mb-2">↗ Datos de salida</p>
                      <div className="space-y-1">
                        {outputEntries.map(([k, v]) => (
                          <div key={k} className="flex items-start gap-2 bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1.5">
                            <span className="text-[10px] font-semibold text-emerald-700 min-w-0 break-words">{k}</span>
                            {renderVal(v) !== '—' && (
                              <span className="text-[10px] text-emerald-500 shrink-0 max-w-[100px] break-words">{renderVal(v)}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Section>
            )
          })()}

          {/* Herramientas con tipo de uso */}
          {step.applications.length > 0 && (
            <Section title="Herramientas">
              <div className="space-y-2">
                {step.applications.map((sa) => sa.application && (() => {
                  const USAGE_LABEL: Record<string, { label: string; bg: string; text: string }> = {
                    input:        { label: '↘ Entrada',      bg: '#EFF6FF', text: '#2563EB' },
                    output:       { label: '↗ Salida',       bg: '#F0FDF4', text: '#16A34A' },
                    both:         { label: '↔ Entrada/Salida',bg: '#F5F3FF', text: '#7C3AED' },
                    manual_entry: { label: '✎ Manual',       bg: '#FFFBEB', text: '#D97706' },
                  }
                  const usage = sa.usage_type ? USAGE_LABEL[sa.usage_type] : null
                  return (
                    <div key={sa.id} className="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5">
                      <AppIcon name={sa.application.name} color={sa.application.color} size={20} iconUrl={sa.application.icon_url} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-700">{sa.application.name}</p>
                        {sa.application.category && (
                          <p className="text-[10px] text-slate-400">{sa.application.category}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {usage && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                            style={{ background: usage.bg, color: usage.text }}>
                            {usage.label}
                          </span>
                        )}
                        {sa.duplicate_percentage != null && sa.duplicate_percentage > 0 && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                            style={{
                              background: sa.duplicate_percentage >= 80 ? colors.danger
                                : sa.duplicate_percentage >= 50 ? colors.warning : colors.success,
                              color: 'white',
                            }}>
                            {sa.duplicate_percentage}% dup
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })())}
              </div>
            </Section>
          )}

          {/* Flujos de datos entre pasos */}
          {(incoming.length > 0 || outgoing.length > 0) && (
            <Section title={`Datos transmitidos · ${incoming.length + outgoing.length} ${(incoming.length + outgoing.length) === 1 ? 'flujo' : 'flujos'}`}>
              <div className="space-y-3">
                {incoming.length > 0 && (
                  <div>
                    <p className="text-[9px] font-bold text-slate-300 uppercase tracking-widest mb-1.5">
                      ↘ Entran en este paso
                    </p>
                    <div className="space-y-1.5">
                      {incoming.map(f => {
                        const method = f.transfer_method ? METHOD_CONFIG[f.transfer_method] : null
                        const risk   = f.error_risk ? RISK_CONFIG[f.error_risk] : null
                        return (
                          <div key={f.id} className="bg-white border border-slate-100 rounded-xl p-3">
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <p className="text-xs font-semibold text-slate-700 leading-tight">
                                {getStepName(f.from_step_id)}
                              </p>
                              {method && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                                  style={{ background: method.bg, color: method.text }}>
                                  {method.label}
                                </span>
                              )}
                            </div>
                            {f.data_name && (
                              <p className="text-[10px] text-slate-500 mb-1.5">"{f.data_name}"</p>
                            )}
                            <div className="flex flex-wrap gap-1">
                              {risk && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                                  style={{ background: risk.bg, color: risk.text }}>
                                  Riesgo {risk.label}
                                </span>
                              )}
                              {f.latency_hours != null && f.latency_hours > 0 && (
                                <span className="text-[9px] text-amber-600 bg-amber-50 font-semibold px-1.5 py-0.5 rounded-full">
                                  +{f.latency_hours}h latencia
                                </span>
                              )}
                              {f.is_duplicate_entry && (
                                <span className="text-[9px] text-amber-700 bg-amber-100 font-bold px-1.5 py-0.5 rounded-full">
                                  Entrada duplicada
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                {outgoing.length > 0 && (
                  <div>
                    <p className="text-[9px] font-bold text-slate-300 uppercase tracking-widest mb-1.5">
                      ↗ Salen de este paso
                    </p>
                    <div className="space-y-1.5">
                      {outgoing.map(f => {
                        const method = f.transfer_method ? METHOD_CONFIG[f.transfer_method] : null
                        const risk   = f.error_risk ? RISK_CONFIG[f.error_risk] : null
                        return (
                          <div key={f.id} className="bg-white border border-slate-100 rounded-xl p-3">
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <p className="text-xs font-semibold text-slate-700 leading-tight">
                                {getStepName(f.to_step_id)}
                              </p>
                              {method && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                                  style={{ background: method.bg, color: method.text }}>
                                  {method.label}
                                </span>
                              )}
                            </div>
                            {f.data_name && (
                              <p className="text-[10px] text-slate-500 mb-1.5">"{f.data_name}"</p>
                            )}
                            <div className="flex flex-wrap gap-1">
                              {risk && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                                  style={{ background: risk.bg, color: risk.text }}>
                                  Riesgo {risk.label}
                                </span>
                              )}
                              {f.latency_hours != null && f.latency_hours > 0 && (
                                <span className="text-[9px] text-amber-600 bg-amber-50 font-semibold px-1.5 py-0.5 rounded-full">
                                  +{f.latency_hours}h latencia
                                </span>
                              )}
                              {f.is_duplicate_entry && (
                                <span className="text-[9px] text-amber-700 bg-amber-100 font-bold px-1.5 py-0.5 rounded-full">
                                  Entrada duplicada
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Campos introducidos por aplicación */}
          {(() => {
            const appsWithFields = step.applications.filter(
              sa => sa.data_entered && sa.data_entered.length > 0
            )
            if (appsWithFields.length === 0) return null
            const totalFields = appsWithFields.reduce((s, sa) => s + sa.data_entered!.length, 0)
            return (
              <Section title={`Campos introducidos · ${totalFields} ${totalFields === 1 ? 'campo' : 'campos'}`}>
                <div className="space-y-3">
                  {appsWithFields.map(sa => (
                    <div key={sa.id}>
                      <div className="flex items-center gap-1.5 mb-2">
                        <AppIcon name={sa.application!.name} color={sa.application!.color} size={14} iconUrl={sa.application!.icon_url} />
                        <span className="text-[11px] font-semibold text-slate-600">{sa.application!.name}</span>
                        <span className="text-[9px] text-slate-400">
                          · {sa.data_entered!.length} {sa.data_entered!.length === 1 ? 'campo' : 'campos'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {sa.data_entered!.map((f, i) => (
                          <span key={i} className={`text-[10px] px-2 py-1 rounded-lg font-medium ${
                            f.is_duplicate ? 'bg-amber-100 text-amber-700' : 'bg-white text-slate-600 border border-slate-200'
                          }`}>
                            {f.field_name}{f.is_duplicate && <span className="ml-1 opacity-60 text-[9px]">dup</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </Section>
            )
          })()}

          {/* Espaciado final */}
          <div className="h-6" />
        </div>
      </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
