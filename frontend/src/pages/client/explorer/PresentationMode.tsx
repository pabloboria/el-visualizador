import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartTooltip, ReferenceLine, ResponsiveContainer,
} from 'recharts'
import { diagnosticsApi, insightsApi, opportunitiesApi, processesApi } from '@/api/apiClient'
import type { Diagnostic, DiagnosticInsights, DiagnosticSummary, Insight, Opportunity, PresentationStep, Process, ProcessFlowData } from '@/types'
import { formatCurrency, hoursToFTE } from '@/utils/format'
import { SlideWrapper } from '@/components/presentation/SlideWrapper'
import { TeleprompterBar } from '@/components/presentation/TeleprompterBar'
import { CostTicker } from '@/components/CostTicker'
import { PersonasTab } from './tabs/PersonasTab'
import { FugasTab } from './tabs/FugasTab'
import { ErroresTab } from './tabs/ErroresTab'
import { SimuladorTab } from './tabs/SimuladorTab'
import { ProcesoTab } from './tabs/ProcesoTab'
import { RaceView } from './tabs/CarreraTab'
import { BrandLogo } from '@/components/ui/BrandLogo'

interface PresentationModeProps {
  diagnosticId: string
  summary: DiagnosticSummary
  processes: Process[]
  onExit: () => void
  onNavigateToProcess: (processId: string) => void
}

// ─── Default slide sequence ────────────────────────────────────────────────────

const DEFAULT_SLIDES: Omit<PresentationStep, 'id'>[] = [
  { type: 'hook',         title: 'El Problema',            order: 1 },
  { type: 'mandate',      title: 'El Mandato',             order: 2 },
  { type: 'heatmap',      title: 'Análisis de Personas',   order: 3 },
  { type: 'leakages',     title: 'Fugas de Ingreso',       order: 4 },
  { type: 'process',      title: 'Proceso de Facturación', order: 5 },
  { type: 'scalability',  title: 'Cliff de Escalabilidad', order: 6 },
  { type: 'insights',     title: 'Inteligencia Operativa', order: 7 },
  { type: 'money_slide',  title: 'Impacto Económico',      order: 8 },
  { type: 'close',        title: 'Próximos Pasos',         order: 9 },
]

// ─── HookSlide — Dark Navy dramático (McKinsey-style) ─────────────────────────

function HookSlide({ summary, diagnostic }: { summary: DiagnosticSummary; diagnostic: Diagnostic | null }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-white px-16 py-12 text-center relative overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #0f1f38 0%, #1a2f50 45%, #0d1a2e 100%)' }}
    >
      {/* Grid texture */}
      <div className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.025) 1px, transparent 1px)', backgroundSize: '40px 40px' }}
      />
      {/* Bottom vignette */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />

      <motion.p
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 text-white/35 text-xs uppercase tracking-[0.22em] font-semibold mb-12"
      >
        Diagnóstico de Procesos · {summary.company_name}
      </motion.p>

      {/* Main number */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.2, duration: 0.7, ease: [0, 0, 0.2, 1] }}
        className="relative z-10"
      >
        <p
          className="font-extralight tabular-nums leading-none text-white"
          style={{ fontSize: 'clamp(72px, 11vw, 128px)', letterSpacing: '-0.04em' }}
        >
          {formatCurrency(summary.total_inefficiency_cost)}
        </p>
        <p className="text-lg lg:text-xl text-white/45 font-light mt-4 tracking-tight">
          quemados cada año en procesos ineficientes
        </p>
        <p className="text-sm text-white/25 font-light mt-1.5 italic">
          Solo en costes operativos directos — sin contar oportunidades perdidas
        </p>
      </motion.div>

      {/* Divider */}
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.6, duration: 0.5 }}
        className="relative z-10 mt-12 w-24 h-[1px] bg-white/15 rounded-full"
      />

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7, duration: 0.5 }}
        className="relative z-10 mt-10 flex gap-12 flex-wrap justify-center"
      >
        {[
          { label: 'Personas en trabajo manual', value: String(hoursToFTE(summary.hours_week_manual)) + ' FTE',                                                                                                  accent: '#EF4444' },
          { label: 'Procesos con ineficiencias',  value: String(summary.processes_count),                                                                                                                         accent: '#F59E0B' },
          {
            label: summary.total_savings_potential > 0 ? 'Dinero recuperable' : 'Oportunidades identificadas',
            value: summary.total_savings_potential > 0 ? formatCurrency(summary.total_savings_potential) : String(summary.opportunities_count),
            accent: '#10B981',
          },
        ].map(({ label, value, accent }) => (
          <div key={label} className="text-center">
            <div className="w-6 h-[2px] rounded-full mx-auto mb-3" style={{ background: accent }} />
            <p className="text-2xl font-light text-white tabular-nums" style={{ letterSpacing: '-0.03em' }}>
              {value}
            </p>
            <p className="text-white/35 text-xs uppercase tracking-[0.12em] mt-1.5">{label}</p>
          </div>
        ))}
      </motion.div>

      {/* Hook quote */}
      {diagnostic?.opening_hook && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1, duration: 0.5 }}
          className="relative z-10 mt-12 text-sm italic text-white/30 max-w-xl leading-relaxed"
        >
          "{diagnostic.opening_hook}"
        </motion.p>
      )}

      {/* Bottom hint */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 0.5 }}
        className="absolute bottom-8 left-0 right-0 text-center text-white/20 text-xs tracking-widest uppercase"
      >
        → Avanza para ver el diagnóstico completo
      </motion.p>
    </div>
  )
}

// ─── MandateSlide ─────────────────────────────────────────────────────────────

function MandateSlide({ summary, diagnostic }: { summary: DiagnosticSummary; diagnostic: Diagnostic | null }) {
  const findings = [
    { value: String(summary.processes_count),               label: 'Procesos auditados',       sub: 'documentados end-to-end',                                                                                    bg: '#0f1f38', accent: '#3B82F6' },
    { value: `${summary.hours_week_manual}h`,               label: 'Horas/sem manuales',       sub: `${hoursToFTE(summary.hours_week_manual)} FTE en trabajo repetitivo`,                                          bg: '#1f0a0a', accent: '#EF4444' },
    { value: String(summary.opportunities_count),           label: 'Oportunidades',            sub: 'de automatización identificadas',                                                                              bg: '#071a10', accent: '#10B981' },
    {
      value: summary.total_revenue_leakage > 0 ? formatCurrency(summary.total_revenue_leakage) : '0 €',
      label: summary.total_revenue_leakage > 0 ? 'Revenue fugándose'  : 'Fugas de ingreso',
      sub:   summary.total_revenue_leakage > 0 ? 'por fricción operativa' : 'sin fugas detectadas',
      bg: '#1a100a', accent: '#F97316',
    },
  ]

  return (
    <div className="flex flex-col h-full" style={{ background: '#0d1117' }}>
      {/* Header section */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="shrink-0 px-16 pt-12 pb-8 text-center"
      >
        <p className="text-white/30 text-xs uppercase tracking-[0.2em] font-semibold mb-4">Lo que encontramos</p>
        <h2 className="text-4xl lg:text-5xl font-extralight text-white" style={{ letterSpacing: '-0.03em' }}>
          {diagnostic?.mandate_description
            ? <span className="italic text-white/70">&ldquo;{diagnostic.mandate_description}&rdquo;</span>
            : 'El estado real de tus operaciones'
          }
        </h2>
        <div className="w-16 h-[1px] bg-white/15 mx-auto mt-6" />
      </motion.div>

      {/* Findings grid */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5, ease: [0, 0, 0.2, 1] }}
        className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-px px-16 pb-12"
        style={{ background: '#1a2030' }}
      >
        {findings.map(({ value, label, sub, bg, accent }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 + i * 0.1, duration: 0.4 }}
            className="flex flex-col justify-between p-8"
            style={{ background: bg }}
          >
            <div className="w-8 h-[2px] rounded-full" style={{ background: accent }} />
            <div>
              <p className="text-4xl lg:text-5xl font-extralight tabular-nums text-white mt-6 mb-2"
                style={{ letterSpacing: '-0.04em' }}>
                {value}
              </p>
              <p className="text-sm font-semibold text-white/70">{label}</p>
              <p className="text-xs text-white/30 mt-1">{sub}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}

// ─── CloseSlide ───────────────────────────────────────────────────────────────

function CloseSlide({ summary, opportunities }: { summary: DiagnosticSummary; opportunities: Opportunity[] }) {
  const quickWins = opportunities.filter(o => o.opportunity_type === 'quick_win').slice(0, 3)
  const dailyCost = summary.total_inefficiency_cost / 365

  const roadmap = [
    { phase: 'Semanas 1–2',  color: '#34D399', name: quickWins[0]?.name ?? 'Análisis y kick-off' },
    { phase: 'Semanas 3–6',  color: '#6EE7B7', name: quickWins[1]?.name ?? 'Quick Wins prioritarios' },
    { phase: 'Meses 2–6',    color: '#A7F3D0', name: quickWins[2]?.name ?? 'Iniciativas estratégicas' },
  ]

  return (
    <div className="flex flex-col h-full text-white relative overflow-hidden"
      style={{ background: 'linear-gradient(150deg, #064e3b 0%, #065f46 50%, #022c22 100%)' }}
    >
      <div className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)', backgroundSize: '40px 40px' }}
      />

      <div className="flex flex-1 flex-col lg:flex-row">

        {/* Columna izquierda — CTA + hoja de ruta */}
        <div className="flex flex-1 flex-col items-start justify-center px-16 py-12 relative z-10">
          <motion.p
            initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}
            className="text-emerald-300/50 text-xs uppercase tracking-[0.2em] font-semibold mb-8"
          >
            {summary.company_name} · Conclusión
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.6, ease: [0, 0, 0.2, 1] }}
            className="font-extralight text-white leading-[1.05] mb-4"
            style={{ fontSize: 'clamp(48px, 6vw, 80px)', letterSpacing: '-0.03em' }}
          >
            ¿Cuándo<br />empezamos?
          </motion.h2>

          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45, duration: 0.4 }}
            className="text-base text-emerald-100/50 font-light mb-8"
          >
            Cada día que pasa son{' '}
            <span className="text-emerald-300 font-semibold">{formatCurrency(dailyCost)}</span>{' '}
            en ineficiencias que no vas a recuperar.
          </motion.p>

          {/* Hoja de ruta */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.5 }}
            className="w-full max-w-sm space-y-2 mb-8"
          >
            {roadmap.map(({ phase, color, name }, i) => (
              <motion.div
                key={phase}
                initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.65 + i * 0.1, duration: 0.35 }}
                className="flex items-center gap-3"
              >
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: color }} />
                <span className="text-xs font-mono uppercase tracking-widest whitespace-nowrap" style={{ color: color + 'aa', minWidth: 90 }}>
                  {phase}
                </span>
                <span className="text-sm text-white/70 leading-snug">{name}</span>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.0, duration: 0.4 }}
            className="text-emerald-300/30 text-xs"
          >
            <p className="font-semibold text-emerald-300/50 mb-0.5">Apralize Innovations</p>
            <p>apralize.com</p>
          </motion.div>
        </div>

        {/* Columna derecha — KPIs */}
        <motion.div
          initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.35, duration: 0.55, ease: [0, 0, 0.2, 1] }}
          className="flex flex-col justify-center gap-4 px-12 py-12 lg:w-[340px] shrink-0"
        >
          {[
            {
              label: 'Ahorro potencial / año',
              value: summary.total_savings_potential > 0 ? formatCurrency(summary.total_savings_potential) : `${summary.opportunities_count} oportunidades`,
              accent: '#34D399', bg: 'rgba(16,185,129,0.08)',
            },
            {
              label: 'Revenue recuperable',
              value: summary.total_revenue_leakage > 0 ? formatCurrency(summary.total_revenue_leakage) : 'Sin fugas detectadas',
              accent: '#6EE7B7', bg: 'rgba(110,231,183,0.06)',
            },
            {
              label: 'Quick Wins identificados',
              value: quickWins.length > 0 ? `${quickWins.length} listos para ejecutar` : `${summary.processes_count} procesos auditados`,
              accent: '#A7F3D0', bg: 'rgba(167,243,208,0.05)',
            },
          ].map(({ label, value, accent, bg }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + i * 0.12, duration: 0.4 }}
              className="rounded-2xl border px-6 py-5"
              style={{ background: bg, borderColor: accent + '30' }}
            >
              <p className="text-2xl font-light tabular-nums" style={{ letterSpacing: '-0.03em', color: accent }}>
                {value}
              </p>
              <p className="text-white/40 text-xs mt-1 uppercase tracking-wider">{label}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  )
}

// ─── Scalability math helpers (inlined from SimuladorTab) ────────────────────

function _manualCostAt(baseline: number, gf: number): number {
  return baseline * (0.65 * gf + 0.35 * Math.pow(gf, 2.3))
}
function _buildStressData(baseline: number) {
  return Array.from({ length: 16 }, (_, i) => {
    const growth = i * 10
    const gf = 1 + growth / 100
    return { growth, cost: Math.round(_manualCostAt(baseline, gf)) }
  })
}

// ─── ScalabilitySlide ─────────────────────────────────────────────────────────

function ScalabilitySlide({ summary, processes }: { summary: DiagnosticSummary; processes: Process[] }) {
  const collapseAt = useMemo(() => {
    const vals = processes.map(p => p.growth_bottleneck_at_percent).filter((v): v is number => v != null && v > 0)
    return vals.length > 0 ? Math.min(...vals) : 75
  }, [processes])

  const [liveGrowth, setLiveGrowth] = useState(0)
  const baseline = summary.total_inefficiency_cost

  useEffect(() => {
    const duration = 8000
    const start = performance.now()
    let raf: number
    function animate(now: number) {
      const t = Math.min((now - start) / duration, 1)
      setLiveGrowth(Math.round(t * collapseAt))
      if (t < 1) raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(raf)
  }, [collapseAt])

  const data = useMemo(() => _buildStressData(baseline), [baseline])
  const fmt = (v: number) => v >= 1000 ? `€${Math.round(v / 1000)}K` : `€${v}`
  const costNow = Math.round(_manualCostAt(baseline, 1 + liveGrowth / 100))

  return (
    <div className="flex flex-col h-full text-white relative overflow-hidden"
      style={{ background: 'linear-gradient(160deg, #0f1f38 0%, #0d1117 60%, #1a0a0a 100%)' }}
    >
      <div className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.018) 1px, transparent 1px)', backgroundSize: '40px 40px' }}
      />
      <div className="relative z-10 px-14 pt-12 pb-4 shrink-0">
        <p className="text-white/30 text-xs uppercase tracking-[0.2em] font-semibold mb-3">Cliff de escalabilidad</p>
        <div className="flex items-end gap-6">
          <div>
            <p className="font-extralight tabular-nums leading-none text-white"
              style={{ fontSize: 'clamp(52px, 7vw, 80px)', letterSpacing: '-0.04em' }}>
              {fmt(costNow)}
            </p>
            <p className="text-white/40 text-sm mt-1">
              coste operativo a <span className="text-red-400 font-semibold">+{liveGrowth}%</span> de crecimiento
            </p>
          </div>
          <motion.div
            className="mb-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest"
            style={{ background: 'rgba(220,38,38,0.15)', color: '#ef4444', border: '1px solid rgba(220,38,38,0.3)' }}
            animate={{ opacity: liveGrowth >= collapseAt ? [0.7, 1, 0.7] : 1 }}
            transition={{ duration: 1.2, repeat: Infinity }}
          >
            Colapso a +{collapseAt}%
          </motion.div>
        </div>
      </div>
      <div className="relative z-10 flex-1 px-8 pb-10">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 24, bottom: 0, left: 8 }}>
            <defs>
              <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
            <XAxis dataKey="growth" tick={{ fontSize: 10, fill: '#475569' }} tickFormatter={v => `+${v}%`} />
            <YAxis tick={{ fontSize: 9, fill: '#475569' }} tickFormatter={fmt} width={56} />
            <RechartTooltip
              contentStyle={{ background: '#0d1117', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
              labelFormatter={v => `Crecimiento +${v}%`}
              formatter={(v: number) => [fmt(v), 'Coste operativo']}
            />
            <ReferenceLine x={collapseAt} stroke="#dc2626" strokeDasharray="4 3" strokeWidth={1.5}
              label={{ value: `Colapso +${collapseAt}%`, position: 'insideTopRight', fontSize: 10, fill: '#ef4444', fontWeight: 700 }}
            />
            <ReferenceLine x={liveGrowth} stroke="rgba(255,255,255,0.25)" strokeWidth={1}
              label={{ value: `Hoy +${liveGrowth}%`, position: 'insideTopLeft', fontSize: 9, fill: 'rgba(255,255,255,0.4)' }}
            />
            <Area type="monotone" dataKey="cost" stroke="#ef4444" strokeWidth={2} fill="url(#costGrad)" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ─── RaceLiveSlide ─────────────────────────────────────────────────────────────

function RaceLiveSlide({
  processes,
  onRaceReady,
}: {
  processes: Process[]
  onRaceReady: (fn: () => void) => void
}) {
  const [flowData, setFlowData] = useState<ProcessFlowData | null>(null)
  const [loading, setLoading]   = useState(true)

  const targetProcess = useMemo(() => {
    const sorted = [...processes].sort((a, b) => (a.priority_order ?? 999) - (b.priority_order ?? 999))
    return sorted.find(p => p.is_priority) ?? processes[0]
  }, [processes])

  useEffect(() => {
    if (!targetProcess) return
    setLoading(true)
    processesApi.getFull(targetProcess.id)
      .then(({ data }) => setFlowData(data))
      .finally(() => setLoading(false))
  }, [targetProcess])

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#0d1117' }}>
        <div className="flex flex-col items-center gap-3">
          <motion.div className="w-10 h-10 rounded-full border-2 border-blue-500/30 border-t-blue-500"
            animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-white/30 text-sm">Cargando carrera…</p>
        </div>
      </div>
    )
  }

  if (!flowData) {
    return (
      <div className="h-full flex items-center justify-center" style={{ background: '#0d1117' }}>
        <p className="text-white/30 text-sm">No hay proceso prioritario configurado.</p>
      </div>
    )
  }

  return (
    <div className="h-full overflow-auto" style={{ background: '#0d1117' }}>
      <div className="px-4 pt-4 pb-2">
        <p className="text-white/25 text-[10px] uppercase tracking-widest font-semibold">
          Pulsa <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/50 font-mono text-[9px]">ESPACIO</kbd> o <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/50 font-mono text-[9px]">R</kbd> para iniciar la carrera
        </p>
      </div>
      <RaceView processData={flowData} onReady={onRaceReady} />
    </div>
  )
}

// ─── InsightsSlide ─────────────────────────────────────────────────────────────

const SEVERITY_STYLES: Record<string, { bar: string; badge: string; bg: string }> = {
  critical: { bar: '#dc2626', badge: 'bg-red-500/15 text-red-400 border border-red-500/20', bg: 'rgba(220,38,38,0.04)' },
  high:     { bar: '#d97706', badge: 'bg-amber-500/15 text-amber-400 border border-amber-500/20', bg: 'rgba(217,119,6,0.04)' },
  medium:   { bar: '#3b82f6', badge: 'bg-blue-500/15 text-blue-400 border border-blue-500/20', bg: 'rgba(59,130,246,0.04)' },
}
const SEVERITY_LABELS: Record<string, string> = { critical: 'Crítico', high: 'Alto', medium: 'Medio' }

function InsightCard({ insight, index }: { insight: Insight; index: number }) {
  const style = SEVERITY_STYLES[insight.severity] ?? SEVERITY_STYLES.medium
  const evidenceHtml = insight.evidence.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
  return (
    <motion.div
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.08, duration: 0.4, ease: [0, 0, 0.2, 1] }}
      className="flex gap-4 rounded-2xl p-5 max-w-2xl w-full"
      style={{ background: style.bg, border: '1px solid rgba(255,255,255,0.06)' }}
    >
      <div className="w-[3px] rounded-full shrink-0 self-stretch" style={{ background: style.bar }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${style.badge}`}>
            {SEVERITY_LABELS[insight.severity]}
          </span>
        </div>
        <p className="text-white/90 text-base font-semibold leading-snug mb-1">{insight.headline}</p>
        <p className="text-white/45 text-sm leading-relaxed"
          dangerouslySetInnerHTML={{ __html: evidenceHtml }}
        />
      </div>
    </motion.div>
  )
}

function InsightsSlide({ insights, visibleCount }: { insights: Insight[]; visibleCount: number }) {
  const shown = insights.slice(0, visibleCount)
  const remaining = insights.length - visibleCount

  return (
    <div className="flex flex-col items-center justify-center h-full gap-5 px-16 py-12 relative overflow-hidden"
      style={{ background: 'linear-gradient(150deg, #0d1117 0%, #0f1520 100%)' }}
    >
      <div className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.015) 1px, transparent 1px)', backgroundSize: '40px 40px' }}
      />
      <div className="relative z-10 w-full max-w-2xl">
        <p className="text-white/25 text-xs uppercase tracking-[0.2em] font-semibold mb-6 text-center">
          Inteligencia Operativa
        </p>
        <AnimatePresence>
          <div className="flex flex-col gap-4">
            {shown.map((ins, i) => <InsightCard key={ins.id} insight={ins} index={i} />)}
          </div>
        </AnimatePresence>
        {remaining > 0 && (
          <motion.p
            key={`rem-${visibleCount}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-white/20 text-xs mt-5 text-center tracking-wide"
          >
            → {remaining} insight{remaining > 1 ? 's' : ''} más — pulsa flecha para continuar
          </motion.p>
        )}
        {remaining === 0 && visibleCount > 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-white/15 text-xs mt-5 text-center tracking-wide"
          >
            → Flecha para continuar
          </motion.p>
        )}
      </div>
    </div>
  )
}

// ─── HelpOverlay ──────────────────────────────────────────────────────────────

function HelpOverlay({ onClose }: { onClose: () => void }) {
  const hotkeys = [
    { key: '→ / Espacio', desc: 'Siguiente slide (o insight)' },
    { key: '←',           desc: 'Slide anterior' },
    { key: 'F',           desc: 'Pantalla completa' },
    { key: 'N',           desc: 'Notas del consultor (teleprompter)' },
    { key: 'T',           desc: 'Toggle contador de coste en vivo' },
    { key: 'R',           desc: 'Iniciar/reiniciar carrera (slide race_live)' },
    { key: 'I',           desc: 'Overlay de insights' },
    { key: '1–9',         desc: 'Saltar al slide número X' },
    { key: '?',           desc: 'Esta ayuda' },
    { key: 'ESC',         desc: 'Salir de la presentación' },
  ]
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center"
      style={{ background: 'rgba(5,8,18,0.88)', backdropFilter: 'blur(16px)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.94, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, y: 12 }}
        transition={{ duration: 0.22, ease: [0, 0, 0.2, 1] }}
        className="rounded-3xl border p-8 w-[480px]"
        style={{ background: '#0d1117', borderColor: 'rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <p className="text-white/70 text-sm font-semibold uppercase tracking-widest">Atajos de teclado</p>
          <button onClick={onClose} className="text-white/30 hover:text-white/60 text-sm transition-colors">✕</button>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {hotkeys.map(({ key, desc }) => (
            <div key={key} className="flex items-center gap-4 py-1.5">
              <kbd className="shrink-0 w-36 text-right font-mono text-xs px-2 py-1 rounded-lg bg-white/6 text-white/50 border border-white/8">
                {key}
              </kbd>
              <span className="text-white/40 text-sm">{desc}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  )
}

// ─── PresentationMode ─────────────────────────────────────────────────────────

export function PresentationMode({
  diagnosticId,
  summary,
  processes,
  onExit,
  onNavigateToProcess: _onNavigateToProcess,
}: PresentationModeProps) {
  const [diagnostic, setDiagnostic] = useState<Diagnostic | null>(null)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [direction, setDirection] = useState(1)
  const [showNote, setShowNote] = useState(false)
  const [showCostTicker, setShowCostTicker] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showInsightsOverlay, setShowInsightsOverlay] = useState(false)
  const [insightVisibleCount, setInsightVisibleCount] = useState(1)
  const [insightsData, setInsightsData] = useState<DiagnosticInsights | null>(null)
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const containerRef = useRef<HTMLDivElement>(null)
  const raceStartRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    diagnosticsApi.get(diagnosticId).then(({ data }) => setDiagnostic(data))
    insightsApi.get(diagnosticId).then(({ data }) => setInsightsData(data)).catch(() => {})
    opportunitiesApi.list(diagnosticId).then(({ data }) => setOpportunities(data)).catch(() => {})
  }, [diagnosticId])

  const EXCLUDED_TYPES = new Set(['ops_canvas', 'errors', 'simulator'])

  let _seenProcess = false
  const slides = (diagnostic?.presentation_steps?.length
    ? [...diagnostic.presentation_steps].sort((a, b) => a.order - b.order)
    : DEFAULT_SLIDES.map((s, i) => ({ ...s, id: `default-${i}` }))
  ).filter(s => {
    if (EXCLUDED_TYPES.has(s.type)) return false
    if (s.type === 'process') {
      if (_seenProcess) return false
      _seenProcess = true
    }
    return true
  })

  const total = slides.length
  const slide = slides[currentIdx]

  const goNext = useCallback(() => {
    if (currentIdx < total - 1) {
      setDirection(1)
      setCurrentIdx((i) => i + 1)
      setShowNote(false)
      setInsightVisibleCount(1)
    }
  }, [currentIdx, total])

  const goPrev = useCallback(() => {
    if (currentIdx > 0) {
      setDirection(-1)
      setCurrentIdx((i) => i - 1)
      setShowNote(false)
      setInsightVisibleCount(1)
    }
  }, [currentIdx])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const currentSlide = slides[currentIdx]

      // race_live: space starts/restarts the race instead of advancing slide
      if (e.key === ' ' && currentSlide?.type === 'race_live') {
        e.preventDefault()
        raceStartRef.current?.()
        return
      }

      // insights: advance within-slide before moving to next slide
      if ((e.key === 'ArrowRight' || e.key === ' ') && currentSlide?.type === 'insights') {
        e.preventDefault()
        const total_ = insightsData?.insights.length ?? 0
        if (insightVisibleCount < total_) {
          setInsightVisibleCount(c => c + 1)
          return
        }
        // all insights shown → fall through to advance slide
      }

      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); goNext() }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev() }
      if (e.key === 'Escape') {
        if (showHelp) { setShowHelp(false); return }
        if (showInsightsOverlay) { setShowInsightsOverlay(false); return }
        onExit()
      }
      if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) containerRef.current?.requestFullscreen?.()
        else document.exitFullscreen?.()
      }
      if (e.key === 'n' || e.key === 'N') { e.stopPropagation(); setShowNote((v) => !v) }
      if (e.key === 't' || e.key === 'T') setShowCostTicker((v) => !v)
      if (e.key === 'r' || e.key === 'R') raceStartRef.current?.()
      if (e.key === 'i' || e.key === 'I') setShowInsightsOverlay((v) => !v)
      if (e.key === '?') setShowHelp((v) => !v)
      // 1–9: jump directly to slide
      const num = parseInt(e.key)
      if (!isNaN(num) && num >= 1 && num <= 9 && num <= total) {
        setDirection(num - 1 > currentIdx ? 1 : -1)
        setCurrentIdx(num - 1)
        setShowNote(false)
        setInsightVisibleCount(1)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [goNext, goPrev, onExit, slides, currentIdx, insightsData, insightVisibleCount, showHelp, showInsightsOverlay, total])

  // Progress ratio for the bar
  const progressRatio = total > 1 ? currentIdx / (total - 1) : 1

  const renderSlide = (s: PresentationStep | Omit<PresentationStep, 'id'>) => {
    const wrapperProps = {
      title: s.title ?? 'Slide',
      subtitle: summary.company_name,
      slideNumber: currentIdx + 1,
      totalSlides: total,
    }

    switch (s.type) {
      case 'hook':
        return <HookSlide summary={summary} diagnostic={diagnostic} />
      case 'mandate':
        return <MandateSlide summary={summary} diagnostic={diagnostic} />
      case 'heatmap':
        return (
          <SlideWrapper {...wrapperProps}>
            <PersonasTab diagnosticId={diagnosticId} />
          </SlideWrapper>
        )
      case 'leakages':
        return (
          <SlideWrapper {...wrapperProps}>
            <FugasTab diagnosticId={diagnosticId} processes={processes} />
          </SlideWrapper>
        )
      case 'errors':
        return (
          <SlideWrapper {...wrapperProps}>
            <ErroresTab diagnosticId={diagnosticId} processes={processes} />
          </SlideWrapper>
        )
      case 'simulator':
      case 'money_slide':
        return (
          <SlideWrapper {...wrapperProps}>
            <SimuladorTab diagnosticId={diagnosticId} summary={summary} processes={processes} />
          </SlideWrapper>
        )
      case 'process':
      case 'ops_canvas':
        return (
          <SlideWrapper {...wrapperProps}>
            <ProcesoTab diagnosticId={diagnosticId} processes={processes} />
          </SlideWrapper>
        )
      case 'scalability':
        return <ScalabilitySlide summary={summary} processes={processes} />
      case 'race_live':
        return (
          <RaceLiveSlide
            processes={processes}
            onRaceReady={(fn) => { raceStartRef.current = fn }}
          />
        )
      case 'insights':
        return (
          <InsightsSlide
            insights={insightsData?.insights ?? []}
            visibleCount={insightVisibleCount}
          />
        )
      case 'close':
        return <CloseSlide summary={summary} opportunities={opportunities} />
      default:
        return (
          <div className="h-full flex items-center justify-center text-ink-tertiary">
            <p className="text-sm">Slide no configurada</p>
          </div>
        )
    }
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#0f1f38] flex flex-col"
    >
      {/* ── Progress bar (top) ─────────────────────────────────────────────── */}
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-white/10 z-10 origin-left">
        <motion.div
          className="h-full bg-accent"
          animate={{ scaleX: progressRatio }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          style={{ transformOrigin: 'left' }}
        />
      </div>

      {/* ── Navbar ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-3 shrink-0 mt-[3px]" style={{ background: 'rgba(5,8,18,0.7)', backdropFilter: 'blur(12px)' }}>
        {/* Logo + slide info */}
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" variant="on-dark" />
          <div>
            <p className="text-white/80 text-xs font-semibold leading-tight">{summary.company_name}</p>
            <p className="text-white/35 text-[10px] tracking-widest uppercase leading-tight mt-px">{slide?.title}</p>
          </div>
        </div>

        {/* Dot navigation — centro */}
        <div className="hidden md:flex items-center gap-1.5">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => { setDirection(i > currentIdx ? 1 : -1); setCurrentIdx(i); setShowNote(false) }}
              className="transition-all duration-200 rounded-full"
              style={{
                width: i === currentIdx ? 20 : 6,
                height: 6,
                background: i === currentIdx ? 'var(--color-accent)' : 'rgba(255,255,255,0.2)',
              }}
              title={slides[i]?.title}
            />
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <span className="text-white/20 text-[10px] hidden lg:block tracking-wide">
            ← → · F · N · T · R · 1–9 · <span className="text-white/35 cursor-pointer hover:text-white/60 transition-colors" onClick={() => setShowHelp(v => !v)}>?</span>
          </span>
          <button
            onClick={() => setShowNote((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-normal ${
              showNote ? 'bg-white/20 text-white' : 'text-white/35 hover:text-white/60'
            }`}
          >
            Nota
          </button>
          <button
            onClick={onExit}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/40 hover:text-white hover:bg-white/10 transition-normal"
          >
            ✕ Salir
          </button>
        </div>
      </div>

      {/* ── Slide content ───────────────────────────────────────────────────── */}
      <div className="flex-1 relative overflow-hidden">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={currentIdx}
            custom={direction}
            initial={{ x: direction * 32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: direction * -32, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 40 }}
            className="absolute inset-0 overflow-hidden"
          >
            {renderSlide(slide)}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* ── Cost ticker overlay (T) ─────────────────────────────────────────── */}
      <AnimatePresence>
        {showCostTicker && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22 }}
            className="absolute top-16 right-6 z-40 w-64"
          >
            <CostTicker annualCost={summary.total_inefficiency_cost} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Insights overlay (I) ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {showInsightsOverlay && insightsData && insightsData.insights.length > 0 && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.22, ease: [0, 0, 0.2, 1] }}
            className="absolute top-16 right-6 z-40 w-80 rounded-2xl border overflow-hidden"
            style={{ background: 'rgba(13,17,23,0.96)', backdropFilter: 'blur(16px)', borderColor: 'rgba(255,255,255,0.08)' }}
          >
            <div className="px-4 py-3 border-b" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
              <p className="text-white/50 text-[10px] uppercase tracking-widest font-semibold">Insights IA</p>
            </div>
            <div className="p-4 flex flex-col gap-3 max-h-96 overflow-y-auto">
              {insightsData.insights.map((ins) => {
                const s = SEVERITY_STYLES[ins.severity] ?? SEVERITY_STYLES.medium
                return (
                  <div key={ins.id} className="flex gap-3" style={{ background: s.bg, borderRadius: 10, padding: '10px 12px' }}>
                    <div className="w-[3px] rounded-full shrink-0" style={{ background: s.bar }} />
                    <div>
                      <p className="text-white/80 text-xs font-semibold leading-snug">{ins.headline}</p>
                      <p className="text-white/35 text-[11px] mt-0.5 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: ins.evidence.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Teleprompter bar (N) ─────────────────────────────────────────────── */}
      <TeleprompterBar
        text={slide && 'consultant_note' in slide && slide.consultant_note ? slide.consultant_note : 'Sin nota de consultor para este slide.'}
        visible={showNote}
      />

      {/* ── Help overlay (?) ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showHelp && <HelpOverlay onClose={() => setShowHelp(false)} />}
      </AnimatePresence>

      {/* ── Navigation footer ───────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-3 shrink-0" style={{ background: 'rgba(5,8,18,0.5)', backdropFilter: 'blur(8px)' }}>
        <button
          onClick={goPrev}
          disabled={currentIdx === 0}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-normal ${
            currentIdx === 0
              ? 'text-white/15 cursor-not-allowed'
              : 'text-white/50 hover:text-white hover:bg-white/8'
          }`}
        >
          ← Anterior
        </button>

        {/* Mobile dot nav */}
        <div className="flex items-center gap-1.5 md:hidden">
          {slides.map((_, i) => (
            <div key={i} className="rounded-full transition-all duration-200"
              style={{ width: i === currentIdx ? 16 : 5, height: 5, background: i === currentIdx ? 'var(--color-accent)' : 'rgba(255,255,255,0.2)' }}
            />
          ))}
        </div>

        <button
          onClick={goNext}
          disabled={currentIdx === total - 1}
          className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold transition-normal ${
            currentIdx === total - 1
              ? 'text-white/15 cursor-not-allowed'
              : 'text-white bg-accent hover:bg-blue-500 shadow-lg shadow-accent/20'
          }`}
        >
          {currentIdx === total - 2 ? 'Conclusión →' : 'Siguiente →'}
        </button>
      </div>
    </div>
  )
}
