import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { opportunitiesApi } from '@/api/apiClient'
import type { DiagnosticSummary, Opportunity, SimulationResult } from '@/types'
import { formatCurrency } from '@/utils/format'

interface WarRoomViewProps {
  diagnosticId: string
  summary: DiagnosticSummary
  opportunities: Opportunity[]
  onExit: () => void
}

function StatBlock({
  label,
  value,
  sub,
  accent,
  delay,
}: {
  label: string
  value: string
  sub?: string
  accent: string
  delay: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0, 0, 0.2, 1] }}
      className="flex flex-col"
    >
      <p className="text-xs uppercase tracking-[0.18em] font-semibold mb-2" style={{ color: accent + 'aa' }}>
        {label}
      </p>
      <p
        className="font-extralight tabular-nums leading-none"
        style={{ fontSize: 'clamp(36px, 5vw, 64px)', letterSpacing: '-0.04em', color: accent }}
      >
        {value}
      </p>
      {sub && (
        <p className="text-sm mt-2 font-light" style={{ color: accent + '66' }}>
          {sub}
        </p>
      )}
    </motion.div>
  )
}

export function WarRoomView({ diagnosticId, summary, opportunities, onExit }: WarRoomViewProps) {
  const [result, setResult] = useState<SimulationResult | null>(null)
  const [loading, setLoading] = useState(true)
  const containerRef = useRef<HTMLDivElement>(null)

  const quickWinIds = opportunities
    .filter(o => o.opportunity_type === 'quick_win')
    .map(o => o.id)

  useEffect(() => {
    const run = async () => {
      const ids = quickWinIds.length > 0 ? quickWinIds : opportunities.map(o => o.id)
      if (ids.length === 0) { setLoading(false); return }
      try {
        const { data } = await opportunitiesApi.simulate(diagnosticId, ids, 0)
        setResult(data)
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [diagnosticId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onExit() }
    window.addEventListener('keydown', onKey)
    containerRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [onExit])

  const costOptimized = result
    ? Math.max(0, summary.total_inefficiency_cost - (result.totals.annual_savings ?? 0))
    : null
  const annualSavings = result?.totals.annual_savings ?? null
  const roi = result?.totals.roi_year1_percent ?? null
  const delta = result ? (result.totals.annual_savings ?? 0) : null

  return (
    <motion.div
      ref={containerRef}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-50 flex flex-col outline-none"
      style={{ background: '#0b1829' }}
    >
      {/* Grid texture */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.02) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="flex items-center justify-between px-10 py-5 border-b relative z-10"
        style={{ borderColor: 'rgba(255,255,255,0.06)' }}
      >
        <div>
          <p className="text-xs uppercase tracking-[0.2em] font-semibold text-white/30">War Room</p>
          <p className="text-white/60 text-sm mt-0.5">{summary.company_name} · Comparativa AS-IS vs TO-BE</p>
        </div>
        <button
          onClick={onExit}
          className="text-white/30 hover:text-white/70 text-xs uppercase tracking-widest transition-colors"
        >
          ESC · Salir
        </button>
      </motion.div>

      {/* Main comparison */}
      <div className="flex flex-1 relative z-10 overflow-hidden">

        {/* AS-IS — izquierda */}
        <div className="flex-1 flex flex-col justify-center px-14 py-10"
          style={{ borderRight: '1px solid rgba(255,255,255,0.04)' }}
        >
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="text-xs uppercase tracking-[0.22em] font-bold text-red-400/70 mb-8"
          >
            ◆ Estado actual
          </motion.p>
          <div className="space-y-8">
            <StatBlock
              label="Coste anual ineficiencias"
              value={formatCurrency(summary.total_inefficiency_cost)}
              sub="gasto operativo no optimizado"
              accent="#F87171"
              delay={0.25}
            />
            <StatBlock
              label="Horas manuales / semana"
              value={`${Math.round(summary.hours_week_manual ?? 0)} h`}
              sub="trabajo repetitivo sin automatizar"
              accent="#FCA5A5"
              delay={0.35}
            />
            <StatBlock
              label="Procesos analizados"
              value={String(summary.processes_count)}
              sub="procesos con ineficiencias documentadas"
              accent="#FECACA"
              delay={0.45}
            />
          </div>
        </div>

        {/* Divisor central */}
        <motion.div
          initial={{ opacity: 0, scaleY: 0 }}
          animate={{ opacity: 1, scaleY: 1 }}
          transition={{ delay: 0.5, duration: 0.6, ease: [0, 0, 0.2, 1] }}
          className="flex flex-col items-center justify-center w-28 shrink-0 gap-3"
        >
          <div className="w-px flex-1" style={{ background: 'linear-gradient(to bottom, transparent, rgba(255,255,255,0.08), transparent)' }} />
          {delta != null && delta > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1.0, duration: 0.4 }}
              className="flex flex-col items-center gap-1 px-3 py-4 rounded-2xl"
              style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}
            >
              <span className="text-emerald-400 text-2xl">→</span>
              <span className="text-emerald-300 text-xs font-bold text-center leading-tight">
                {formatCurrency(delta)}<br />
                <span className="font-normal opacity-70">ahorrado</span>
              </span>
            </motion.div>
          )}
          <div className="w-px flex-1" style={{ background: 'linear-gradient(to bottom, transparent, rgba(255,255,255,0.08), transparent)' }} />
        </motion.div>

        {/* TO-BE — derecha */}
        <div className="flex-1 flex flex-col justify-center px-14 py-10">
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="text-xs uppercase tracking-[0.22em] font-bold text-emerald-400/70 mb-8"
          >
            ◆ Estado objetivo
          </motion.p>
          {loading ? (
            <div className="flex items-center gap-3 text-white/30">
              <span className="w-5 h-5 border border-white/20 border-t-white/60 rounded-full animate-spin" />
              <span className="text-sm">Calculando simulación…</span>
            </div>
          ) : result ? (
            <div className="space-y-8">
              <StatBlock
                label="Coste tras optimización"
                value={costOptimized != null ? formatCurrency(costOptimized) : '—'}
                sub={`Quick Wins aplicados: ${quickWinIds.length > 0 ? quickWinIds.length : opportunities.length}`}
                accent="#34D399"
                delay={0.55}
              />
              <StatBlock
                label="Ahorro operativo / año"
                value={annualSavings != null ? formatCurrency(annualSavings) : '—'}
                sub="reducción directa de costes"
                accent="#6EE7B7"
                delay={0.65}
              />
              <StatBlock
                label="ROI año 1"
                value={roi != null ? `${Math.round(roi)}%` : '—'}
                sub="retorno sobre la inversión"
                accent="#A7F3D0"
                delay={0.75}
              />
            </div>
          ) : (
            <p className="text-white/30 text-sm">No hay oportunidades configuradas para simular.</p>
          )}
        </div>
      </div>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.1, duration: 0.4 }}
        className="flex items-center justify-between px-10 py-4 relative z-10"
        style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
      >
        <p className="text-white/20 text-xs">Apralize Innovations · apralize.com</p>
        <p className="text-white/15 text-xs">Pulsa ESC para salir del War Room</p>
      </motion.div>
    </motion.div>
  )
}
