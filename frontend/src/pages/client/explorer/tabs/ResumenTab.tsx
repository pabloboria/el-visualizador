import { useEffect, useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { heatmapApi, insightsApi } from '@/api/apiClient'
import type { DiagnosticSummary, DiagnosticInsights, Process, HeatmapData } from '@/types'
import { InsightPanel } from '@/components/insights/InsightPanel'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList,
} from 'recharts'
import { formatCurrency, formatPercent, hoursToFTE } from '@/utils/format'
import { useCountUp } from '@/hooks/useCountUp'
import { colors } from '@/styles/theme'

interface ResumenTabProps {
  diagnosticId: string
  summary: DiagnosticSummary
  processes: Process[]
}

// ── Severity config ─────────────────────────────────────────────────────────

const SEVERITY_STYLE = {
  critical: { dot: colors.danger,  bg: '#FEF2F2', color: colors.danger  },
  high:     { dot: colors.warning, bg: '#FFFBEB', color: '#92400E'      },
  medium:   { dot: colors.leakage, bg: '#FFF7ED', color: '#9A3412'      },
  info:     { dot: colors.accent,  bg: '#EFF6FF', color: '#1D4ED8'      },
} as const

type AlertSeverity = keyof typeof SEVERITY_STYLE

interface DashboardAlert {
  id:       string
  severity: AlertSeverity
  text:     string
  extra?:   string
}

const PROCESS_TYPE_LABEL: Record<string, string> = {
  manual:         'Manual',
  semi_automated: 'Semi-auto',
  automated:      'Automatizado',
}

// ── Bar chart Y-axis tick (wraps long names across 2 lines) ─────────────────

function WrappedYAxisTick({ x, y, payload }: { x: number; y: number; payload: { value: string } }) {
  const text: string = payload.value
  const maxChars = 18
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length > maxChars && current) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)

  const lineH = 13
  const totalH = lines.length * lineH
  const offsetY = -(totalH - lineH) / 2

  return (
    <g transform={`translate(${x},${y})`}>
      {lines.map((line, i) => (
        <text key={i} x={0} y={offsetY + i * lineH} dy="0.35em" textAnchor="end" fill="#64748B" fontSize={11}>
          {line}
        </text>
      ))}
    </g>
  )
}

// ── Bar chart tooltip ────────────────────────────────────────────────────────

function BarChartTooltip({ active, payload, label }: {
  active?:  boolean
  payload?: { name: string; value: number }[]
  label?:   string
}) {
  if (!active || !payload?.length) return null
  const actual     = payload.find(p => p.name === 'actual')?.value     ?? 0
  const optimizado = payload.find(p => p.name === 'optimizado')?.value ?? 0
  const ahorro     = actual - optimizado

  return (
    <div style={{
      background: '#0F172A', color: '#F8FAFC',
      borderRadius: 10, padding: '10px 14px',
      border: '1px solid rgba(255,255,255,0.10)',
      fontSize: 12, minWidth: 200,
    }}>
      <p style={{ opacity: 0.55, marginBottom: 8, fontSize: 11 }}>{label}</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ color: colors.danger }}>Actual</span>
        <span>{formatCurrency(actual)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ color: colors.success }}>Optimizado</span>
        <span>{formatCurrency(optimizado)}</span>
      </div>
      {ahorro > 0 && (
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          marginTop: 8, borderTop: '1px solid rgba(255,255,255,0.10)', paddingTop: 8,
        }}>
          <span style={{ color: colors.success, fontWeight: 700 }}>Ahorro</span>
          <span style={{ fontWeight: 700, color: colors.success }}>{formatCurrency(ahorro)}</span>
        </div>
      )}
    </div>
  )
}

// ── Main component ───────────────────────────────────────────────────────────

export function ResumenTab({ diagnosticId, summary, processes }: ResumenTabProps) {
  const [heatmap,         setHeatmap]         = useState<HeatmapData | null>(null)
  const [heatmapLoading,  setHeatmapLoading]  = useState(true)
  const [insightsData,    setInsightsData]    = useState<DiagnosticInsights | null>(null)
  const [insightsLoading, setInsightsLoading] = useState(true)

  useEffect(() => {
    heatmapApi.get(diagnosticId)
      .then(({ data }) => { setHeatmap(data); setHeatmapLoading(false) })
      .catch(() => setHeatmapLoading(false))
  }, [diagnosticId])

  useEffect(() => {
    insightsApi.get(diagnosticId)
      .then(({ data }) => { setInsightsData(data); setInsightsLoading(false) })
      .catch(() => setInsightsLoading(false))
  }, [diagnosticId])

  const handleRefreshInsights = () => {
    setInsightsLoading(true)
    insightsApi.refresh(diagnosticId)
      .then(({ data }) => { setInsightsData(data); setInsightsLoading(false) })
      .catch(() => setInsightsLoading(false))
  }

  // ── Hooks always called in same order ──────────────────────────────────────
  const heroAnimated    = useCountUp(summary.total_inefficiency_cost, 2000)
  const leakageAnimated = useCountUp(summary.total_revenue_leakage,   1400)
  const savingsAnimated = useCountUp(summary.total_savings_potential,  1400)

  // ── Derived data ───────────────────────────────────────────────────────────
  const spofPersons = useMemo(
    () => heatmap?.persons.filter(p => p.is_only_person) ?? [],
    [heatmap]
  )
  // Combina SPOFs de personas (heatmap) y de pasos (summary).
  // Si el heatmap no tiene personas configuradas, los pasos SPOF garantizan
  // que el riesgo sea visible igualmente.
  const spofCount = Math.max(spofPersons.length, summary.spof_steps_count ?? 0)

  const capacityConcentrationPct = useMemo(() => {
    if (!heatmap) return 0
    const total = heatmap.persons.reduce((s, p) => s + p.total_hours_week, 0)
    const spof  = spofPersons.reduce((s, p) => s + p.total_hours_week, 0)
    return total > 0 ? Math.round((spof / total) * 100) : 0
  }, [heatmap, spofPersons])

  const chartData = useMemo(() => {
    return [...processes]
      .filter(p => (p.total_annual_cost ?? 0) > 0)
      .sort((a, b) => (b.total_annual_cost ?? 0) - (a.total_annual_cost ?? 0))
      .slice(0, 5)
      .map(p => {
        // Solo calcular "optimizado" si hay datos reales de objetivo configurados.
        // Nunca usar fallbacks hardcodeados (0.4 / 0.3) — eso inventa números.
        const hasHoursTarget = p.target_hours_week != null && (p.total_hours_week ?? 0) > 0
        const hasErrorTarget = p.target_error_rate_monthly != null && (p.error_rate_monthly ?? 0) > 0
        const hasRealTarget  = hasHoursTarget || hasErrorTarget

        const actual = Math.round(p.total_annual_cost ?? 0)

        if (!hasRealTarget) {
          return { name: p.name, actual, optimizado: undefined as number | undefined, ahorro: 0 }
        }

        const hoursRatio = hasHoursTarget ? p.target_hours_week! / p.total_hours_week! : 1
        const errorRatio = hasErrorTarget ? p.target_error_rate_monthly! / p.error_rate_monthly! : 1
        const optimizado = Math.min(
          Math.round((p.annual_cost_hours ?? 0) * hoursRatio + (p.annual_cost_errors ?? 0) * errorRatio),
          actual,
        )
        return { name: p.name, actual, optimizado, ahorro: Math.max(0, actual - optimizado) }
      })
  }, [processes])

  const anyHasOptimizado = useMemo(() => chartData.some(d => d.optimizado !== undefined), [chartData])

  const totalChartSavings = useMemo(
    () => chartData.reduce((s, d) => s + d.ahorro, 0),
    [chartData]
  )

  const alerts = useMemo((): DashboardAlert[] => {
    const list: DashboardAlert[] = []

    spofPersons.forEach(p => {
      list.push({
        id:       `spof-${p.key}`,
        severity: 'critical',
        text:     `SPOF crítico: ${p.name ?? 'Persona sin nombre'}${p.role ? ` · ${p.role}` : ''} — sin sustituto`,
      })
    })

    processes
      .filter(p => (p.error_rate_monthly ?? 0) > 8)
      .sort((a, b) => (b.error_rate_monthly ?? 0) - (a.error_rate_monthly ?? 0))
      .slice(0, 3)
      .forEach(p => {
        list.push({
          id:    `err-${p.id}`,
          severity: 'high',
          text:  `Tasa de error ${formatPercent(p.error_rate_monthly ?? 0, 1)}: ${p.name}`,
          extra: p.annual_cost_errors ? `${formatCurrency(p.annual_cost_errors)}/año en errores` : undefined,
        })
      })

    processes
      .filter(p => p.is_priority && (p.growth_bottleneck_at_percent ?? 0) > 0)
      .slice(0, 2)
      .forEach(p => {
        list.push({
          id:       `bottle-${p.id}`,
          severity: 'medium',
          text:     `Cuello de botella al ${formatPercent(p.growth_bottleneck_at_percent ?? 0, 0)} de crecimiento: ${p.name}`,
        })
      })

    if ((summary.global_dup_percent ?? 0) > 50) {
      list.push({
        id:       'dup',
        severity: 'info',
        text:     `Duplicación de datos: ${formatPercent(summary.global_dup_percent ?? 0, 1)} global — ineficiencia sistémica`,
      })
    }

    return list
  }, [spofPersons, processes, summary.global_dup_percent])

  const topProcessesTable = useMemo(
    () => [...processes]
      .filter(p => (p.total_annual_cost ?? 0) > 0)
      .sort((a, b) => (b.total_annual_cost ?? 0) - (a.total_annual_cost ?? 0))
      .slice(0, 5),
    [processes]
  )

  const processesWithAbandonment = useMemo(
    () => processes.filter(p => (p.customer_abandonment_rate ?? 0) > 0).length,
    [processes]
  )

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* ── 1. HERO ──────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0, 0, 0.2, 1] }}
        className="relative rounded-2xl p-10 text-white overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)' }}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/[0.04] to-transparent pointer-events-none" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.20em] text-white/40 mb-4">
          Impacto Económico Total Detectado
        </p>
        <p
          className="text-6xl font-light tabular-nums mb-6 text-white"
          style={{ letterSpacing: '-0.04em' }}
        >
          {formatCurrency(heroAnimated)}
        </p>
        <div className="flex flex-wrap gap-2.5">
          {[
            `${summary.processes_count} proceso${summary.processes_count !== 1 ? 's' : ''} analizados`,
            `${hoursToFTE(summary.hours_week_manual)} FTE en trabajo manual`,
            `${summary.opportunities_count} oportunidades identificadas`,
          ].map(text => (
            <span
              key={text}
              className="px-3 py-1 rounded-full text-xs font-medium"
              style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.60)' }}
            >
              {text}
            </span>
          ))}
        </div>
      </motion.div>

      {/* ── 2. 3 KPI ESTRATÉGICAS ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

        {/* Fuga de Ingresos */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0 }}
          className="relative bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden p-6 flex flex-col"
        >
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: colors.leakage }} />
          <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400 mb-4 mt-1">
            Fuga de Ingresos Anual
          </p>
          <p
            className="text-4xl font-light tabular-nums mb-1"
            style={{ color: colors.leakage, letterSpacing: '-0.03em' }}
          >
            {formatCurrency(leakageAnimated)}
          </p>
          <p className="text-sm font-medium text-slate-500 mb-4">por año</p>
          <p className="text-xs text-slate-400 mt-auto">
            {processesWithAbandonment > 0
              ? `${processesWithAbandonment} proceso${processesWithAbandonment !== 1 ? 's' : ''} con abandono de cliente`
              : 'Ingresos no capturados por ineficiencias'
            }
          </p>
        </motion.div>

        {/* Riesgo de Continuidad */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className={`relative bg-white rounded-2xl border overflow-hidden p-6 flex flex-col shadow-sm ${
            spofCount > 0 ? 'border-red-200' : 'border-slate-100'
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: colors.danger }} />
          <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400 mb-4 mt-1">
            Riesgo de Continuidad Operativa
          </p>
          {heatmapLoading ? (
            <p className="text-4xl font-light text-slate-300 mb-1" style={{ letterSpacing: '-0.03em' }}>—</p>
          ) : (
            <p
              className="text-4xl font-light tabular-nums mb-1"
              style={{ color: colors.danger, letterSpacing: '-0.03em' }}
            >
              {spofCount}
            </p>
          )}
          <p className="text-sm font-medium text-slate-500 mb-4">
            {spofCount === 1 ? 'SPOF crítico detectado' : spofCount === 0 ? 'sin SPOFs detectados' : 'SPOFs críticos detectados'}
          </p>
          <p className="text-xs text-slate-400 mt-auto">
            {heatmapLoading
              ? 'Analizando...'
              : spofCount > 0
                ? `${spofCount} persona${spofCount !== 1 ? 's' : ''} sin sustituto · ${capacityConcentrationPct}% capacidad concentrada`
                : 'Resiliencia operativa adecuada'
            }
          </p>
        </motion.div>

        {/* Potencial de Automatización */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="relative bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden p-6 flex flex-col"
        >
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: colors.success }} />
          <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400 mb-4 mt-1">
            Potencial de Automatización
          </p>

          {summary.opportunities_count > 0 && summary.has_uncomputed_roi && (summary.total_savings_potential ?? 0) === 0 ? (
            // Hay oportunidades sin ROI calculado aún
            <>
              <p className="text-4xl font-light mb-1" style={{ color: '#94A3B8', letterSpacing: '-0.03em' }}>—</p>
              <p className="text-sm font-medium text-slate-500 mb-4">
                {summary.opportunities_count} oportunidad{summary.opportunities_count !== 1 ? 'es' : ''} identificada{summary.opportunities_count !== 1 ? 's' : ''}
              </p>
              <p className="text-xs text-slate-400 mt-auto">ROI pendiente de calcular</p>
            </>
          ) : summary.opportunities_count > 0 && !summary.has_uncomputed_roi && (summary.total_savings_potential ?? 0) === 0 ? (
            // ROI calculado, resultado real es €0
            <>
              <p className="text-4xl font-light mb-1" style={{ color: '#94A3B8', letterSpacing: '-0.03em' }}>€0</p>
              <p className="text-sm font-medium text-slate-500 mb-4">
                {summary.opportunities_count} oportunidad{summary.opportunities_count !== 1 ? 'es' : ''} sin valor cuantificado
              </p>
              <p className="text-xs text-slate-400 mt-auto">Revisar inputs de ROI en cada oportunidad</p>
            </>
          ) : (
            <>
              <p
                className="text-4xl font-light tabular-nums mb-1"
                style={{ color: colors.success, letterSpacing: '-0.03em' }}
              >
                {formatCurrency(savingsAnimated)}
              </p>
              <p className="text-sm font-medium text-slate-500 mb-4">recuperables / año</p>
              <p className="text-xs text-slate-400 mt-auto">
                = {hoursToFTE(summary.hours_week_manual)} FTE liberables para trabajo estratégico
              </p>
            </>
          )}
        </motion.div>
      </div>

      {/* ── 3. INTELIGENCIA OPERATIVA (AI Insights) ──────────────────────── */}
      {(insightsLoading || (insightsData && insightsData.insights.length > 0)) && (
        <InsightPanel
          insights={insightsData?.insights ?? null}
          loading={insightsLoading}
          generatedAt={insightsData?.generated_at}
          onRefresh={handleRefreshInsights}
        />
      )}

      {/* ── 4. CHART + ALERTAS ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-6">

        {/* Bar Chart */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400 mb-1">
            {anyHasOptimizado ? 'Coste Actual vs. Optimizado' : 'Coste por Proceso'}
          </p>
          <p className="text-xs text-slate-400 mb-6">
            {anyHasOptimizado
              ? 'Top 5 procesos por coste anual · rojo = estado actual · verde = tras optimización'
              : 'Top 5 procesos por coste anual · basado en horas semanales por proceso'
            }
          </p>

          {chartData.length === 0 ? (
            <div className="flex items-center justify-center h-48">
              <p className="text-sm text-slate-300">Sin datos de coste de procesos</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                  barCategoryGap="28%"
                  barGap={3}
                >
                  <CartesianGrid horizontal={false} stroke="#F1F5F9" strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    tickFormatter={v => v >= 1000 ? `€${Math.round(v / 1000)}K` : `€${v}`}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={160}
                    tick={<WrappedYAxisTick x={0} y={0} payload={{ value: '' }} />}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<BarChartTooltip />} cursor={{ fill: '#F8FAFC' }} />
                  <Bar
                    dataKey="actual"
                    name="actual"
                    fill={colors.danger}
                    radius={[0, 4, 4, 0]}
                    barSize={10}
                    animationBegin={300}
                    animationDuration={800}
                  >
                    {!anyHasOptimizado && (
                      <LabelList
                        dataKey="actual"
                        position="right"
                        style={{ fontSize: 10, fill: '#94A3B8', fontWeight: 500 }}
                        formatter={(v: number) => v >= 1000 ? `€${Math.round(v / 1000)}K` : `€${v}`}
                      />
                    )}
                  </Bar>
                  {anyHasOptimizado && (
                    <Bar
                      dataKey="optimizado"
                      name="optimizado"
                      fill={colors.success}
                      radius={[0, 4, 4, 0]}
                      barSize={10}
                      animationBegin={500}
                      animationDuration={800}
                    >
                      <LabelList
                        dataKey="optimizado"
                        position="right"
                        style={{ fontSize: 10, fill: colors.success, fontWeight: 600 }}
                        formatter={(v: number) => v != null ? (v >= 1000 ? `€${Math.round(v / 1000)}K` : `€${v}`) : ''}
                      />
                    </Bar>
                  )}
                </BarChart>
              </ResponsiveContainer>

              {/* Legend + savings */}
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-50">
                <div className="flex items-center gap-5">
                  {([
                    { color: colors.danger,  label: 'Actual' },
                    ...(anyHasOptimizado ? [{ color: colors.success, label: 'Optimizado' }] : []),
                  ] as { color: string; label: string }[]).map(({ color, label }) => (
                    <div key={label} className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: color }} />
                      <span className="text-[11px] text-slate-400">{label}</span>
                    </div>
                  ))}
                </div>
                {totalChartSavings > 0 && (
                  <p className="text-xs font-semibold text-slate-600">
                    Ahorro potencial:{' '}
                    <span style={{ color: colors.success }}>{formatCurrency(totalChartSavings)}/año</span>
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Alertas de Consultoría */}
        <div
          className="rounded-2xl p-6 flex flex-col"
          style={{ background: '#0F172A' }}
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 mb-5">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <motion.span
                className="absolute inline-flex h-full w-full rounded-full bg-red-400"
                animate={{ scale: [1, 2.2, 1], opacity: [0.8, 0, 0.8] }}
                transition={{ duration: 1.8, repeat: Infinity }}
              />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
            </span>
            <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400">
              Alertas de Consultoría
            </p>
          </div>

          {alerts.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <p className="text-2xl mb-2">✓</p>
                <p className="text-sm text-slate-500">Sin alertas críticas detectadas</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5 overflow-y-auto flex-1">
              {alerts.map((alert, i) => {
                const s = SEVERITY_STYLE[alert.severity]
                return (
                  <motion.div
                    key={alert.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + i * 0.06, duration: 0.3 }}
                    className="flex items-start gap-2.5"
                  >
                    <div
                      className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: s.dot }}
                    />
                    <div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {alert.text}
                      </p>
                      {alert.extra && (
                        <p className="text-[10px] mt-0.5" style={{ color: s.dot }}>
                          {alert.extra}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── 4. RESUMEN EJECUTIVO ──────────────────────────────────────────── */}
      {summary.executive_summary && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="relative bg-white rounded-2xl border border-slate-100 shadow-sm p-6 overflow-hidden"
        >
          <div
            className="absolute top-0 left-0 bottom-0 w-1 rounded-l-2xl"
            style={{ background: colors.primary }}
          />
          <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400 mb-3 pl-4">
            Resumen Ejecutivo
          </p>
          <p className="text-sm text-slate-500 leading-relaxed italic whitespace-pre-line pl-4">
            {summary.executive_summary}
          </p>
        </motion.div>
      )}

      {/* ── 5. TABLA PROCESOS PRIORITARIOS ───────────────────────────────── */}
      {topProcessesTable.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden"
        >
          <div
            className="px-6 py-4 border-b border-slate-50"
            style={{ background: 'linear-gradient(to right, #FAFBFC, #F8FAFC)' }}
          >
            <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400">
              Procesos Prioritarios — Top 5 por Coste
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-50">
                  {['Proceso', 'Tipo', 'Coste/año', 'Personas', 'Error mensual', 'Estado'].map(h => (
                    <th
                      key={h}
                      className="px-6 py-3 text-left text-[10px] font-semibold text-slate-400 uppercase tracking-wider whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {topProcessesTable.map((p, i) => (
                  <tr key={p.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'}>
                    <td className="px-6 py-3.5 font-medium text-slate-800">
                      {p.name}
                    </td>
                    <td className="px-6 py-3.5 text-slate-400">
                      {PROCESS_TYPE_LABEL[p.process_type ?? ''] ?? '—'}
                    </td>
                    <td className="px-6 py-3.5 font-semibold tabular-nums whitespace-nowrap" style={{ color: colors.danger }}>
                      {formatCurrency(p.total_annual_cost ?? 0)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 tabular-nums">
                      {p.people_involved ?? '—'}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 tabular-nums">
                      {p.error_rate_monthly != null ? formatPercent(p.error_rate_monthly, 1) : '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap"
                        style={p.is_priority
                          ? { background: '#FEE2E2', color: colors.danger }
                          : { background: '#F1F5F9', color: '#475569' }
                        }
                      >
                        {p.is_priority ? 'Prioritario' : (PROCESS_TYPE_LABEL[p.process_type ?? ''] ?? '—')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

    </div>
  )
}
