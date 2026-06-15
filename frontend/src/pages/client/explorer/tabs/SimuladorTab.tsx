import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartTooltip, ResponsiveContainer, ReferenceLine, ReferenceArea,
  ScatterChart, Scatter, ZAxis,
} from 'recharts'
import { insightsApi, opportunitiesApi } from '@/api/apiClient'
import type { DiagnosticInsights, DiagnosticSummary, Insight, Opportunity, Process, SimulationResult } from '@/types'
import { formatCurrency, formatPayback, formatPercent } from '@/utils/format'
import { useCountUp } from '@/hooks/useCountUp'
import { colors, paybackColor } from '@/styles/theme'
import { EmptyState, EmptyDataIcon } from '@/components/ui/EmptyState'
import { useToast } from '@/components/ui/ToastContext'

interface SimuladorTabProps {
  diagnosticId: string
  summary: DiagnosticSummary | null
  processes?: Process[]
}

// ── Stress model ───────────────────────────────────────────────────────────────

/**
 * Proyección de coste sin automatizar a un factor de crecimiento `gf`.
 * - Componente laboral: crece linealmente (más personas)
 * - Componente de errores: crece superlinealmente (más transacciones × más personas × más fricción)
 */
function manualCostAt(baseline: number, gf: number): number {
  return baseline * (0.65 * gf + 0.35 * Math.pow(gf, 2.3))
}

/**
 * Proyección de coste CON automatización.
 * El residual (tareas no eliminadas) escala sublinealmente en ambas direcciones.
 * Floor: 15% del baseline (costes fijos irrenunciables).
 */
function automatedCostAt(baseline: number, annualValue: number, gf: number): number {
  const residual = Math.max(baseline * 0.15, baseline - annualValue)
  return Math.max(baseline * 0.15, residual * Math.pow(gf, 0.45))
}

/** Genera los 16 puntos del gráfico de divergencia (0% a 150%). */
function buildStressData(baseline: number, annualValue: number) {
  return Array.from({ length: 16 }, (_, i) => {
    const growth = i * 10          // 0..150
    const gf     = 1 + growth / 100
    const manual    = Math.round(manualCostAt(baseline, gf))
    const automated = Math.round(automatedCostAt(baseline, annualValue, gf))
    const gap       = annualValue > 0 ? Math.max(0, manual - automated) : 0
    return { growth, manual, automated, gap }
  })
}

// ── Types ─────────────────────────────────────────────────────────────────────

const TYPE_LABEL: Record<string, string> = {
  quick_win:    'Ganancia rápida',
  strategic:    'Estratégica',
  nice_to_have: 'Deseable',
}

const TYPE_COLOR: Record<string, string> = {
  quick_win:    'bg-emerald-100 text-emerald-700',
  strategic:    'bg-blue-100 text-blue-700',
  nice_to_have: 'bg-slate-100 text-slate-600',
}

// ── StressHeader ──────────────────────────────────────────────────────────────

function StressHeader({
  baseline,
  growthPercent,
  collapseAt,
  annualValue,
  hoursWeekManual,
  onGrowthChange,
}: {
  baseline: number
  growthPercent: number
  collapseAt: number
  annualValue: number
  hoursWeekManual: number
  onGrowthChange: (v: number) => void
}) {
  const gf          = 1 + growthPercent / 100
  const costAtGrowth = manualCostAt(baseline, gf)
  const costAutoAt   = automatedCostAt(baseline, annualValue, gf)
  const gap3y        = (costAtGrowth - costAutoAt) * 3

  // Headcount extra: proyectar horas manuales con el crecimiento + error overhead
  const currentFTE   = Math.max(1, Math.round(hoursWeekManual / 40))
  const futureFTE    = Math.ceil(hoursWeekManual * gf * 1.25 / 40)
  const extraFTE     = Math.max(0, futureFTE - currentFTE)

  const animCost  = useCountUp(costAtGrowth, 600)
  const animExtra = useCountUp(extraFTE, 600)
  const animGap   = useCountUp(gap3y, 700)

  const isCrisis  = growthPercent >= collapseAt
  const isTension = growthPercent >= collapseAt * 0.65
  const isWarning = growthPercent >= collapseAt * 0.35

  const accentColor = isCrisis  ? '#dc2626'
    : isTension ? '#ea580c'
    : isWarning ? '#d97706'
    : '#1E3A5F'

  const riskLabel = isCrisis  ? 'Presión operativa alta'
    : isTension ? 'Tensión creciente'
    : isWarning ? 'Zona de atención'
    : 'Estructura estable'

  const headline = isCrisis
    ? `A este ritmo, la estructura actual requeriría una reestructuración operativa`
    : growthPercent === 0
    ? '¿Qué ocurre si la empresa crece sin optimizar la operativa?'
    : `Con un crecimiento del +${growthPercent}%, el coste operativo escala desproporcionadamente`

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      {/* Barra de estado — fina línea de color en la parte superior */}
      <motion.div
        animate={{ backgroundColor: accentColor }}
        transition={{ duration: 0.4 }}
        className="h-1 w-full"
      />

      {/* Título */}
      <div className="px-6 pt-5 pb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] uppercase tracking-widest font-semibold text-slate-400">
            Proyección de escalabilidad
          </span>
          <motion.span
            animate={{ color: accentColor }}
            transition={{ duration: 0.4 }}
            className="text-[10px] uppercase tracking-widest font-bold"
          >
            {riskLabel}
          </motion.span>
        </div>
        <h2 className="text-base font-semibold text-slate-800 leading-snug">
          {headline}
        </h2>
      </div>

      {/* 3 KPIs */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100">
        {/* KPI 1 — Coste proyectado */}
        <div className="px-5 py-4">
          <p className="text-[9px] uppercase tracking-widest font-semibold text-slate-400 mb-1.5">
            Coste sin optimizar
          </p>
          <motion.p
            animate={{ color: isCrisis ? '#dc2626' : isTension ? '#ea580c' : '#1E3A5F' }}
            transition={{ duration: 0.4 }}
            className="text-2xl font-bold tabular-nums leading-none"
            style={{ letterSpacing: '-0.02em' }}
          >
            {formatCurrency(animCost)}
          </motion.p>
          <p className="text-[11px] text-slate-400 mt-1">
            /año{growthPercent > 0 && baseline > 0 && (
              <span className="font-medium text-slate-500">
                {' '}· +{Math.round(((costAtGrowth / baseline) - 1) * 100)}% vs. hoy
              </span>
            )}
          </p>
        </div>

        {/* KPI 2 — Personas extra */}
        <div className="px-5 py-4">
          <p className="text-[9px] uppercase tracking-widest font-semibold text-slate-400 mb-1.5">
            Personas adicionales
          </p>
          <p className="text-2xl font-bold tabular-nums leading-none text-slate-700"
            style={{ letterSpacing: '-0.02em' }}>
            {extraFTE > 0 ? `+${Math.round(animExtra)}` : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {extraFTE > 0 ? 'estimadas para absorber la demanda' : 'con el crecimiento actual'}
          </p>
        </div>

        {/* KPI 3 — Diferencial 3 años */}
        <div className="px-5 py-4">
          <p className="text-[9px] uppercase tracking-widest font-semibold text-slate-400 mb-1.5">
            Diferencial a 3 años
          </p>
          <p className="text-2xl font-bold tabular-nums leading-none text-slate-700"
            style={{ letterSpacing: '-0.02em' }}>
            {annualValue > 0 ? formatCurrency(animGap) : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {annualValue > 0 ? 'entre operar manual vs. optimizado' : 'activa oportunidades para calcular'}
          </p>
        </div>
      </div>

      {/* Slider */}
      <div className="px-6 py-5 bg-slate-50 border-t border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold text-slate-500">Escenario de crecimiento</span>
          <motion.span
            animate={{ color: accentColor }}
            transition={{ duration: 0.4 }}
            className="text-sm font-bold tabular-nums"
          >
            +{growthPercent}%
          </motion.span>
        </div>

        <div className="relative mb-3">
          <div className="w-full h-1.5 rounded-full overflow-hidden flex">
            <div className="bg-emerald-200" style={{ flexBasis: '33%' }} />
            <div className="bg-amber-200" style={{ flexBasis: '25%' }} />
            <div className="bg-orange-300" style={{ flexBasis: '22%' }} />
            <div className="bg-red-300 flex-1" />
          </div>
          <input
            type="range"
            min="0"
            max="150"
            step="5"
            value={growthPercent}
            onChange={(e) => onGrowthChange(Number(e.target.value))}
            className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
            style={{ zIndex: 10 }}
          />
          <motion.div
            animate={{ backgroundColor: accentColor, borderColor: accentColor }}
            transition={{ duration: 0.4 }}
            className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 bg-white shadow"
            style={{ left: `calc(${(growthPercent / 150) * 100}% - 7px)`, pointerEvents: 'none' }}
          />
        </div>

        <div className="flex justify-between text-[9px] text-slate-400 font-medium uppercase tracking-wider">
          <span>Estable</span>
          <span>Tensión</span>
          <span>Riesgo</span>
          <span>Presión alta</span>
        </div>
      </div>
    </div>
  )
}

// ── DivergenceChart ───────────────────────────────────────────────────────────

function DivergenceChartTooltip({ active, payload, label }: {
  active?: boolean
  payload?: { name: string; value: number; color: string }[]
  label?: number
}) {
  if (!active || !payload?.length) return null
  const manual    = payload.find(p => p.name === 'manual')?.value ?? 0
  const automated = payload.find(p => p.name === 'automated')?.value ?? 0
  const gap = manual - automated

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-xl px-3.5 py-2.5 text-xs min-w-[200px]">
      <p className="text-slate-400 mb-2 font-medium">+{label}% crecimiento</p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            <span className="text-slate-400">Sin automatizar</span>
          </div>
          <span className="font-bold text-red-400 tabular-nums">{formatCurrency(manual)}</span>
        </div>
        {automated > 0 && (
          <div className="flex justify-between gap-4">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-slate-400">Con automatización</span>
            </div>
            <span className="font-bold text-emerald-400 tabular-nums">{formatCurrency(automated)}</span>
          </div>
        )}
        {gap > 0 && automated > 0 && (
          <div className="flex justify-between gap-4 pt-1 border-t border-slate-700 mt-1">
            <span className="text-slate-500">Precio de no actuar</span>
            <span className="font-black text-rose-400 tabular-nums">{formatCurrency(gap)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

function DivergenceChart({
  baseline,
  annualValue,
  currentGrowth,
  collapseAt,
  onGrowthChange,
}: {
  baseline: number
  annualValue: number
  currentGrowth: number
  collapseAt: number
  onGrowthChange: (v: number) => void
}) {
  const data = useMemo(
    () => buildStressData(baseline, annualValue),
    [baseline, annualValue],
  )

  const fmt = (v: number) => {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M€`
    if (v >= 1_000)     return `${(v / 1_000).toFixed(0)}k€`
    return `${v}€`
  }

  return (
    <div className="bg-slate-950 rounded-2xl border border-slate-800 px-2 pb-3 pt-4">
      <div className="flex items-center gap-3 px-4 mb-3">
        <div className="flex-1">
          <p className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">
            Curvas de coste · Sin automatizar vs. Con automatización
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px]">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-0.5 bg-red-500 rounded" />
            <span className="text-slate-500">Sin automatizar</span>
          </div>
          {annualValue > 0 && (
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 bg-emerald-500 rounded" />
              <span className="text-slate-500">Con automatización</span>
            </div>
          )}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={260}>
        <AreaChart
          data={data}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
          style={{ cursor: 'crosshair' }}
          onClick={(chartData) => {
            if (chartData?.activeLabel !== undefined) {
              onGrowthChange(Number(chartData.activeLabel))
            }
          }}
        >
          <defs>
            <linearGradient id="gradManual" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#EF4444" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#EF4444" stopOpacity={0.04} />
            </linearGradient>
            <linearGradient id="gradAuto" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#10B981" stopOpacity={0.5} />
              <stop offset="100%" stopColor="#10B981" stopOpacity={0.06} />
            </linearGradient>
            <linearGradient id="gradGap" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#ef4444" stopOpacity={0.55} />
              <stop offset="100%" stopColor="#ef4444" stopOpacity={0.08} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis
            dataKey="growth"
            tick={{ fontSize: 9, fill: '#475569' }}
            tickFormatter={(v) => `+${v}%`}
            interval={1}
          />
          <YAxis
            tick={{ fontSize: 9, fill: '#475569' }}
            tickFormatter={fmt}
            width={52}
          />
          <RechartTooltip content={<DivergenceChartTooltip />} />

          {/* Línea de colapso */}
          <ReferenceLine
            x={collapseAt}
            stroke="#dc2626"
            strokeDasharray="4 3"
            strokeWidth={1.5}
            label={{
              value: `Colapso +${collapseAt}%`,
              position: 'insideTopRight',
              fontSize: 9,
              fill: '#ef4444',
              fontWeight: 700,
            }}
          />

          {/* Marcador de posición actual del slider */}
          {currentGrowth > 0 && (
            <ReferenceLine
              x={currentGrowth}
              stroke="#94a3b8"
              strokeDasharray="2 2"
              strokeWidth={1}
              label={{
                value: `▼ Hoy +${currentGrowth}%`,
                position: 'insideTopLeft',
                fontSize: 8,
                fill: '#94a3b8',
              }}
            />
          )}

          {/* Zona de peligro: desde collapseAt en adelante */}
          <ReferenceArea
            x1={collapseAt} x2={150}
            fill="rgba(239,68,68,0.06)"
            stroke="none"
          />

          {/* Área manual (rojo, detrás) */}
          <Area
            type="monotone"
            dataKey="manual"
            stroke="#EF4444"
            strokeWidth={2.5}
            fill="url(#gradManual)"
          />

          {/* Gap fill: "precio de la inacción" (rojo intenso, encima del automated) */}
          {annualValue > 0 && (
            <Area
              type="monotone"
              dataKey="gap"
              stroke="none"
              strokeWidth={0}
              fill="url(#gradGap)"
              dot={false}
              legendType="none"
            />
          )}

          {/* Área automatizado (verde, encima — cubre la parte baja) */}
          {annualValue > 0 && (
            <Area
              type="monotone"
              dataKey="automated"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#gradAuto)"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── CollapseWarning ───────────────────────────────────────────────────────────

function CollapseWarning({
  growthPercent,
  collapseAt,
  hoursWeekManual,
}: {
  growthPercent: number
  collapseAt: number
  hoursWeekManual: number
}) {
  const gf       = 1 + growthPercent / 100
  const currentFTE = Math.max(1, Math.round(hoursWeekManual / 40))
  const futureFTE  = Math.ceil(hoursWeekManual * gf * 1.25 / 40)
  const extraFTE   = Math.max(0, futureFTE - currentFTE)

  // Coste de contratar esas personas extra (€50k/FTE promedio)
  const hiringCost = extraFTE * 50_000

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.3 }}
      className="rounded-2xl border border-amber-200 bg-amber-50 px-6 py-5"
    >
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0 mt-0.5">
          <span className="text-amber-600 text-sm">!</span>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-800 mb-1">
            Punto de presión operativa detectado a partir de +{collapseAt}% de crecimiento
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            La estructura operativa actual presenta limitaciones de absorción a este nivel de demanda.
            {extraFTE > 0 && (
              <> Para mantener los niveles de servicio se estimaría incorporar{' '}
                <strong className="text-slate-700 font-semibold">{extraFTE} {extraFTE === 1 ? 'persona' : 'personas'}</strong>
                {' '}({formatCurrency(hiringCost)} en estructura de personal),
                sin resolver el problema de fondo de la operativa manual.
              </>
            )}
          </p>
          <p className="text-[11px] text-amber-600 mt-2 font-medium">
            La optimización operativa permite escalar sin incrementar la estructura de coste fijo.
          </p>
        </div>
      </div>
    </motion.div>
  )
}

// ── ContratarPanel ────────────────────────────────────────────────────────────

function ContratarPanel({
  hoursWeekManual,
  result,
}: {
  hoursWeekManual: number
  result: { totals: { investment: number; total_value: number; payback_months: number } } | null
}) {
  if (!result || result.totals.investment === 0) return null

  const FTE_ANNUAL = 50_000
  // Usar la misma lógica que StressHeader: horas actuales → FTE base, proyección a 1.25× crecimiento
  const currentFTE = Math.max(1, Math.round(hoursWeekManual / 40))
  const futureFTE  = Math.ceil(hoursWeekManual * 1.25 / 40)
  const extraFTE   = Math.max(1, futureFTE - currentFTE)
  const hiringYear1  = extraFTE * FTE_ANNUAL
  const hiring3y     = hiringYear1 * 3
  const auto3y       = result.totals.investment - result.totals.total_value * 3
  const savings3y    = hiring3y - result.totals.investment + result.totals.total_value * 3
  const winnerHiring = auto3y >= hiring3y

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl border border-border-subtle bg-surface-0 p-5"
    >
      <p className="text-xs font-semibold text-ink-secondary uppercase tracking-widest mb-4">
        Contratar vs. Automatizar — 3 años
      </p>
      <div className="grid grid-cols-2 gap-3 mb-4">
        {/* Contratar */}
        <div className={`rounded-xl p-4 border ${winnerHiring ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-slate-50'}`}>
          <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold mb-2">Contratar personas</p>
          <p className="text-2xl font-light tabular-nums text-slate-700" style={{ letterSpacing: '-0.03em' }}>
            {formatCurrency(hiring3y)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">{extraFTE} FTE × €{FTE_ANNUAL.toLocaleString('es-ES')} × 3 años</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Coste fijo recurrente, sin reducir carga manual</p>
        </div>
        {/* Automatizar */}
        <div className={`rounded-xl p-4 border ${!winnerHiring ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
          <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold mb-2">Automatizar</p>
          <p className="text-2xl font-light tabular-nums text-slate-700" style={{ letterSpacing: '-0.03em' }}>
            {formatCurrency(result.totals.investment)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            Inversión única · recuperación en {result.totals.payback_months.toFixed(0)} meses
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            +{formatCurrency(result.totals.total_value * 3)} valor generado en 3 años
          </p>
        </div>
      </div>
      {savings3y > 0 && (
        <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3">
          <span className="text-emerald-500 text-lg">✦</span>
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              La automatización ahorra {formatCurrency(savings3y)} sobre contratar en 3 años
            </p>
            <p className="text-[10px] text-emerald-600 mt-0.5">
              Equivale a {extraFTE} persona{extraFTE > 1 ? 's' : ''} liberada{extraFTE > 1 ? 's' : ''} para trabajo de mayor valor
            </p>
          </div>
        </div>
      )}
    </motion.div>
  )
}

// ── ChartTooltip (existente) ──────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: {
  active?: boolean
  payload?: { name: string; value: number; color: string }[]
  label?: number
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-ink text-white rounded-lg shadow-lg px-3 py-2 text-xs min-w-[160px]">
      <p className="text-ink-disabled mb-1.5">Mes {label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4 mb-0.5">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
            <span className="text-white/70">
              {p.name === 'cumulative_savings' ? 'Ahorro acum.' : 'Valor neto'}
            </span>
          </div>
          <span className="font-medium tabular-nums">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

// ── KpiChip ───────────────────────────────────────────────────────────────────

function KpiChip({
  label,
  value,
  format,
  highlighted = false,
}: {
  label: string
  value: number
  format: 'currency' | 'percent' | 'months'
  highlighted?: boolean
}) {
  const animated = useCountUp(value, 800)
  const display =
    format === 'currency' ? formatCurrency(animated) :
    format === 'percent'  ? formatPercent(animated, 0) :
    formatPayback(animated)

  return (
    <div
      className={`rounded-xl px-4 py-3.5 flex-1 min-w-[140px] transition-normal ${
        highlighted
          ? 'bg-gradient-to-br from-primary to-accent text-white shadow-md ring-1 ring-white/10'
          : 'bg-surface-0 border border-border-subtle shadow-xs'
      }`}
    >
      <p className={`label mb-1 ${highlighted ? 'text-white/60' : ''}`}>{label}</p>
      <p
        className={`text-xl font-semibold tabular-nums ${highlighted ? 'text-white' : 'text-ink'}`}
        style={{ letterSpacing: '-0.02em' }}
      >
        {value === 0 ? '—' : display}
      </p>
    </div>
  )
}

// ── OpportunityToggle ─────────────────────────────────────────────────────────

function OpportunityToggle({
  opp,
  active,
  onToggle,
}: {
  opp: Opportunity
  active: boolean
  onToggle: () => void
}) {
  const t = opp.opportunity_type ?? 'nice_to_have'
  return (
    <motion.div
      layout
      onClick={onToggle}
      className={`rounded-xl border p-3.5 cursor-pointer transition-all ${
        active
          ? 'border-emerald-300 bg-emerald-50 shadow-sm'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`relative w-10 h-5 rounded-full shrink-0 mt-0.5 transition-colors ${
            active ? 'bg-emerald-500' : 'bg-slate-300'
          }`}
        >
          <div
            className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
              active ? 'left-5' : 'left-0.5'
            }`}
          />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-800 mb-0.5">{opp.name}</p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${TYPE_COLOR[t]}`}>
              {TYPE_LABEL[t] ?? t}
            </span>
            {opp.estimated_weeks != null && (
              <span className="text-[10px] text-slate-400">{opp.estimated_weeks} sem.</span>
            )}
            {opp.impact_score != null && (
              <span className="text-[10px] text-slate-400">Impacto {opp.impact_score}/10</span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ── CumulativeChart ───────────────────────────────────────────────────────────

function CumulativeChart({ data }: { data: SimulationResult['cumulative_24m'] }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[160px] flex items-center justify-center text-slate-300 text-sm">
        Activa oportunidades para ver la proyección de ahorro
      </div>
    )
  }
  const fmt = (v: number) =>
    Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(0)}k€` : `${v.toFixed(0)}€`

  return (
    <ResponsiveContainer width="100%" height={160}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="gradSavings" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor={colors.success} stopOpacity={0.3} />
            <stop offset="95%" stopColor={colors.success} stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="gradNet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor={colors.accent} stopOpacity={0.35} />
            <stop offset="95%" stopColor={colors.accent} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
        <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94A3B8' }} tickFormatter={(m) => `m${m}`} interval={5} />
        <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} tickFormatter={fmt} width={48} />
        <RechartTooltip content={<ChartTooltip />} />
        <ReferenceLine y={0} stroke="#CBD5E1" strokeDasharray="4 2"
          label={{ value: 'Breakeven', position: 'insideTopLeft', fontSize: 9, fill: '#94A3B8' }} />
        <Area type="monotone" dataKey="cumulative_savings" stroke={colors.success} strokeWidth={2} fill="url(#gradSavings)" />
        <Area type="monotone" dataKey="net_value" stroke={colors.accent} strokeWidth={2} fill="url(#gradNet)" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

// ── HistoricalCostSection ─────────────────────────────────────────────────────

function HistoricalCostSection({
  summary,
  result,
}: {
  summary: DiagnosticSummary | null
  result: SimulationResult | null
}) {
  const [years, setYears] = useState(3)
  const annualCost  = summary?.total_inefficiency_cost ?? 0
  const annualValue = result?.totals.total_value ?? 0
  const investment  = result?.totals.investment ?? 0

  const historicalData = Array.from({ length: years }, (_, i) => ({
    year:      i + 1,
    quemado:   Math.round(annualCost * (i + 1)),
    recuperado: Math.round(Math.max(0, annualValue * (i + 1) - investment)),
  }))

  const totalBurned    = annualCost * years
  const totalRecovered = Math.max(0, annualValue * years - investment)
  const fmt = (v: number) =>
    Math.abs(v) >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M€`
    : Math.abs(v) >= 1000    ? `${(v / 1000).toFixed(1)}k€`
    : `${Math.round(v)}€`

  return (
    <div className="bg-surface-0 rounded-2xl border border-border-subtle shadow-sm p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h4 className="font-semibold text-ink text-sm tracking-tight">Coste histórico acumulado</h4>
          <p className="text-xs text-ink-tertiary mt-0.5">¿Cuánto lleva quemando este problema?</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="label">Años:</span>
          <input
            type="range" min="1" max="10" step="1" value={years}
            onChange={(e) => setYears(Number(e.target.value))}
            className="w-24 accent-primary"
          />
          <span className="text-xs font-semibold text-ink w-3 text-right tabular-nums">{years}</span>
        </div>
      </div>
      <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 mb-3">
        <p className="text-xs text-danger mb-0.5">
          Si este problema lleva <strong>{years} año{years !== 1 ? 's' : ''}</strong> sin resolver:
        </p>
        <p className="text-lg font-semibold text-danger tabular-nums" style={{ letterSpacing: '-0.02em' }}>
          {formatCurrency(totalBurned)} quemados
        </p>
        {totalRecovered > 0 && (
          <p className="text-xs text-success mt-1">
            Con las oportunidades activas recuperaríais{' '}
            <strong>{formatCurrency(totalRecovered)}</strong> en ese mismo periodo.
          </p>
        )}
      </div>
      <ResponsiveContainer width="100%" height={100}>
        <AreaChart data={historicalData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="gradBurned" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={colors.danger} stopOpacity={0.3} />
              <stop offset="95%" stopColor={colors.danger} stopOpacity={0.03} />
            </linearGradient>
            <linearGradient id="gradRecov" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={colors.success} stopOpacity={0.3} />
              <stop offset="95%" stopColor={colors.success} stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <XAxis dataKey="year" tick={{ fontSize: 9, fill: '#94A3B8' }} tickFormatter={(y) => `Año ${y}`} />
          <YAxis tick={{ fontSize: 9, fill: '#94A3B8' }} tickFormatter={fmt} width={44} />
          <RechartTooltip
            formatter={(v: number, name: string) => [
              formatCurrency(v),
              name === 'quemado' ? 'Sin intervención' : 'Con intervención',
            ]}
            labelFormatter={(y) => `Año ${y}`}
            contentStyle={{ fontSize: 10, borderRadius: 8 }}
          />
          <Area type="monotone" dataKey="quemado" stroke={colors.danger} strokeWidth={1.5} fill="url(#gradBurned)" />
          {totalRecovered > 0 && (
            <Area type="monotone" dataKey="recuperado" stroke={colors.success} strokeWidth={1.5} fill="url(#gradRecov)" />
          )}
        </AreaChart>
      </ResponsiveContainer>
      {investment > 0 && totalRecovered > 0 && (
        <p className="text-[9px] text-slate-400 mt-1.5 text-center">
          Inversión única deducida en año 1 · Los beneficios son recurrentes anuales
        </p>
      )}
    </div>
  )
}

// ── MoneySlide ─────────────────────────────────────────────────────────────────

const COLS: [string, string][] = [
  ['Solución',             'text-left'],
  ['Inversión',            'text-right'],
  ['Ahorro directo /año',  'text-right'],
  ['Ingresos adicionales /año', 'text-right'],
  ['Fugas recuperadas /año',   'text-right'],
  ['Total valor /año',         'text-right'],
  ['Recuperación',             'text-center'],
]

function MoneySlide({ result }: { result: SimulationResult }) {
  if (result.rows.length === 0) return null
  return (
    <div className="bg-surface-0 rounded-2xl border border-border-subtle shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-border-subtle bg-surface-1">
        <h3 className="font-semibold text-ink text-sm tracking-tight">Resumen ejecutivo de ROI</h3>
        <p className="text-2xs text-ink-tertiary mt-0.5 tracking-label uppercase">
          Oportunidades activas · Payback:{' '}
          <span className="text-success">verde ≤6m</span>{' '}·{' '}
          <span className="text-warning">amarillo ≤12m</span>{' '}·{' '}
          <span className="text-danger">rojo &gt;12m</span>
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-surface-1 border-b border-border">
              {COLS.map(([label, align]) => (
                <th key={label} className={`px-4 py-3 label ${align} border-r border-border-subtle last:border-r-0`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {result.rows.map((row, i) => (
              <motion.tr
                key={row.opportunity_id}
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04, ease: [0, 0, 0.2, 1], duration: 0.3 }}
                className="hover:bg-surface-1 transition-fast"
              >
                <td className="px-4 py-3.5 font-medium text-ink border-r border-border-subtle">{row.name}</td>
                <td className="px-4 py-3.5 text-right text-ink-secondary tabular-nums border-r border-border-subtle">{formatCurrency(row.investment)}</td>
                <td className="px-4 py-3.5 text-right text-success font-medium tabular-nums border-r border-border-subtle">{formatCurrency(row.annual_savings)}</td>
                <td className="px-4 py-3.5 text-right text-accent tabular-nums border-r border-border-subtle">{formatCurrency(row.revenue_uplift)}</td>
                <td className="px-4 py-3.5 text-right text-leakage tabular-nums border-r border-border-subtle">{formatCurrency(row.leakage_recovered)}</td>
                <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums border-r border-border-subtle">{formatCurrency(row.total_value)}</td>
                <td className="px-4 py-3.5 text-center">
                  <span
                    className="inline-block px-2.5 py-1 rounded-full text-2xs font-semibold text-white"
                    style={{ backgroundColor: paybackColor(row.payback_months) }}
                  >
                    {formatPayback(row.payback_months)}
                  </span>
                </td>
              </motion.tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-primary text-white shadow-inner">
              <td className="px-4 py-4 font-semibold text-sm tracking-wide border-r border-white/10">TOTAL</td>
              <td className="px-4 py-4 text-right font-semibold tabular-nums border-r border-white/10">{formatCurrency(result.totals.investment)}</td>
              <td className="px-4 py-4 text-right font-semibold tabular-nums text-emerald-300 border-r border-white/10">{formatCurrency(result.totals.annual_savings)}</td>
              <td className="px-4 py-4 text-right font-semibold tabular-nums text-blue-300 border-r border-white/10">{formatCurrency(result.totals.revenue_uplift)}</td>
              <td className="px-4 py-4 text-right font-semibold tabular-nums text-orange-300 border-r border-white/10">{formatCurrency(result.totals.leakage_recovered)}</td>
              <td className="px-4 py-4 text-right font-bold tabular-nums text-base border-r border-white/10">{formatCurrency(result.totals.total_value)}</td>
              <td className="px-4 py-4 text-center">
                <span
                  className="inline-block px-2.5 py-1 rounded-full text-2xs font-semibold text-white border border-white/30"
                  style={{ backgroundColor: paybackColor(result.totals.payback_months) }}
                >
                  {formatPayback(result.totals.payback_months)}
                </span>
              </td>
            </tr>
            <tr className="bg-primary-dark text-white/70 text-xs">
              <td className="px-4 py-2.5 border-r border-white/[0.08]" colSpan={4}>
                <span className="label text-white/40">ROI Año 1</span>{' '}
                <span className="font-bold text-white text-sm tabular-nums">
                  {formatPercent(result.totals.roi_year1_percent, 0)}
                </span>
              </td>
              <td className="px-4 py-2.5 text-right" colSpan={3}>
                <span className="label text-white/40">Valor total anual</span>{' '}
                <span className="font-bold text-white tabular-nums">{formatCurrency(result.totals.total_value)}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

// ── Next Steps ────────────────────────────────────────────────────────────────

const NEXT_STEPS = [
  {
    step: '01',
    title: 'Validación del diagnóstico',
    desc: 'Sesión de revisión con tu equipo para confirmar los datos y priorizar oportunidades.',
  },
  {
    step: '02',
    title: 'Diseño del plan de acción',
    desc: 'Hoja de ruta de 90 días con los quick wins y el calendario de implementación.',
  },
  {
    step: '03',
    title: 'Implementación y seguimiento',
    desc: 'Acompañamiento durante la ejecución con métricas de impacto en tiempo real.',
  },
]

// ── Scenarios ────────────────────────────────────────────────────────────────

interface Scenario {
  id: string
  name: string
  activeIds: string[]
  growthPercent: number
}

function loadScenarios(diagnosticId: string): Scenario[] {
  try {
    const raw = localStorage.getItem(`scenarios_${diagnosticId}`)
    return raw ? (JSON.parse(raw) as Scenario[]) : []
  } catch {
    return []
  }
}

function saveScenarios(diagnosticId: string, scenarios: Scenario[]) {
  localStorage.setItem(`scenarios_${diagnosticId}`, JSON.stringify(scenarios))
}

function ScenarioBar({
  diagnosticId,
  activeIds,
  growthPercent,
  opportunityIds,
  onLoad,
}: {
  diagnosticId: string
  activeIds: Set<string>
  growthPercent: number
  opportunityIds: string[]
  onLoad: (ids: Set<string>, growth: number) => void
}) {
  const [scenarios, setScenarios] = useState<Scenario[]>(() => loadScenarios(diagnosticId))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName]   = useState('')
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null)

  const scenarioNames = ['A', 'B', 'C', 'D', 'E', 'F']
  const nextName = `Escenario ${scenarioNames[scenarios.length] ?? scenarios.length + 1}`

  const handleSave = () => {
    const newScenario: Scenario = {
      id: crypto.randomUUID(),
      name: nextName,
      activeIds: [...activeIds],
      growthPercent,
    }
    const updated = [...scenarios, newScenario]
    setScenarios(updated)
    saveScenarios(diagnosticId, updated)
    setActiveScenarioId(newScenario.id)
  }

  const handleLoad = (s: Scenario) => {
    // Validate: filter out deleted opportunities
    const validIds = new Set(s.activeIds.filter(id => opportunityIds.includes(id)))
    onLoad(validIds, s.growthPercent)
    setActiveScenarioId(s.id)
  }

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const updated = scenarios.filter(s => s.id !== id)
    setScenarios(updated)
    saveScenarios(diagnosticId, updated)
    if (activeScenarioId === id) setActiveScenarioId(null)
  }

  const handleRenameCommit = (id: string) => {
    if (!editName.trim()) { setEditingId(null); return }
    const updated = scenarios.map(s => s.id === id ? { ...s, name: editName.trim() } : s)
    setScenarios(updated)
    saveScenarios(diagnosticId, updated)
    setEditingId(null)
  }

  if (scenarios.length === 0) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-slate-400">Guarda combinaciones de oportunidades como escenarios:</span>
        <button
          onClick={handleSave}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary border border-primary/30 bg-primary/5 rounded-full px-3 py-1 hover:bg-primary/10 transition-fast"
        >
          <span>+</span> Guardar escenario actual
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-[10px] uppercase tracking-widest font-semibold text-slate-400">Escenarios</span>
      {scenarios.map((s) => (
        <div key={s.id} className="relative group">
          {editingId === s.id ? (
            <input
              autoFocus
              value={editName}
              onChange={e => setEditName(e.target.value)}
              onBlur={() => handleRenameCommit(s.id)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleRenameCommit(s.id)
                if (e.key === 'Escape') setEditingId(null)
              }}
              className="text-[11px] font-medium border border-primary rounded-full px-3 py-1 outline-none w-32 bg-white"
            />
          ) : (
            <button
              onClick={() => handleLoad(s)}
              onDoubleClick={() => { setEditingId(s.id); setEditName(s.name) }}
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium rounded-full px-3 py-1 transition-fast ${
                activeScenarioId === s.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s.name}
              <span
                onClick={(e) => handleDelete(s.id, e)}
                className="opacity-0 group-hover:opacity-60 hover:!opacity-100 ml-0.5 text-[10px] cursor-pointer"
              >
                ✕
              </span>
            </button>
          )}
        </div>
      ))}
      {scenarios.length < 6 && (
        <button
          onClick={handleSave}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 border border-slate-200 rounded-full px-2.5 py-1 hover:border-primary hover:text-primary transition-fast"
          title="Guardar estado actual como nuevo escenario"
        >
          +
        </button>
      )}
    </div>
  )
}

// ── ImpactEffortMatrix ────────────────────────────────────────────────────────

function quadrantInfo(impact: number, effort: number): { label: string; color: string } {
  if (impact >= 5 && effort < 5)  return { label: 'Quick Win',   color: '#10B981' }
  if (impact >= 5 && effort >= 5) return { label: 'Estratégico', color: '#3B82F6' }
  if (impact < 5  && effort >= 5) return { label: 'Evitar',      color: '#EF4444' }
  return                                 { label: 'Deseable',    color: '#94A3B8' }
}

const QUADRANT_LABELS = [
  { label: 'Quick Win',   color: '#10B981' },
  { label: 'Estratégico', color: '#3B82F6' },
  { label: 'Deseable',    color: '#94A3B8' },
  { label: 'Evitar',      color: '#EF4444' },
]

function ImpactEffortMatrix({ opportunities }: { opportunities: Opportunity[] }) {
  const plotData = opportunities
    .filter(o => o.impact_score != null && o.effort_score != null)
    .map(o => ({
      x: o.effort_score as number,
      y: o.impact_score as number,
      name: o.name,
      ...quadrantInfo(o.impact_score as number, o.effort_score as number),
    }))

  if (plotData.length === 0) return null

  const CustomDot = (props: Record<string, unknown>) => {
    const { cx, cy, payload } = props as { cx: number; cy: number; payload: { color: string; name: string; label: string; x: number; y: number } }
    return (
      <g>
        <circle cx={cx} cy={cy} r={7} fill={payload.color} opacity={0.85} stroke="white" strokeWidth={1.5} />
        <title>{payload.name} — {payload.label} (Impacto {payload.y}/10, Esfuerzo {payload.x}/10)</title>
      </g>
    )
  }

  const MatrixTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: { name: string; label: string; color: string; x: number; y: number } }> }) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    return (
      <div className="bg-slate-900 text-white rounded-lg px-3 py-2 text-xs shadow-xl max-w-[200px]">
        <p className="font-semibold mb-0.5 truncate">{d.name}</p>
        <p style={{ color: d.color }} className="font-medium">{d.label}</p>
        <p className="text-slate-400 mt-1">Impacto {d.y}/10 · Esfuerzo {d.x}/10</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <div className="flex items-start justify-between mb-4 gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-slate-400 mb-0.5">Priorización</p>
          <h4 className="font-semibold text-slate-800 text-sm">Matriz Impacto–Esfuerzo</h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {plotData.length} de {opportunities.length} oportunidad{opportunities.length !== 1 ? 'es' : ''} con puntuación
          </p>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 justify-end">
          {QUADRANT_LABELS.map(({ label, color }) => (
            <div key={label} className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
              <span className="text-[10px] text-slate-500 whitespace-nowrap">{label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative">
        {/* Quadrant background labels */}
        <div className="absolute pointer-events-none" style={{ top: 8, left: 48, right: 12, bottom: 30 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', width: '100%', height: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', padding: '6px' }}>
              <span style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#10B981', fontWeight: 700, opacity: 0.5 }}>Quick Wins</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', padding: '6px' }}>
              <span style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#3B82F6', fontWeight: 700, opacity: 0.5 }}>Estratégicos</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-start', padding: '6px' }}>
              <span style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#94A3B8', fontWeight: 700, opacity: 0.5 }}>Deseables</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', padding: '6px' }}>
              <span style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#EF4444', fontWeight: 700, opacity: 0.5 }}>Evitar</span>
            </div>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={280}>
          <ScatterChart margin={{ top: 8, right: 12, bottom: 20, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis
              type="number" dataKey="x" name="Esfuerzo"
              domain={[0.5, 10.5]} ticks={[1,2,3,4,5,6,7,8,9,10]}
              tick={{ fontSize: 9, fill: '#94A3B8' }} axisLine={false} tickLine={false}
              label={{ value: 'Esfuerzo →', position: 'insideBottom', offset: -12, fontSize: 9, fill: '#94A3B8' }}
            />
            <YAxis
              type="number" dataKey="y" name="Impacto"
              domain={[0.5, 10.5]} ticks={[1,2,3,4,5,6,7,8,9,10]}
              tick={{ fontSize: 9, fill: '#94A3B8' }} axisLine={false} tickLine={false}
              label={{ value: 'Impacto', angle: -90, position: 'insideLeft', fontSize: 9, fill: '#94A3B8' }}
              width={48}
            />
            <ZAxis range={[60, 60]} />
            <RechartTooltip content={<MatrixTooltip />} />
            {/* Divisores de cuadrantes */}
            <ReferenceLine x={5.5} stroke="#CBD5E1" strokeDasharray="4 2" strokeWidth={1} />
            <ReferenceLine y={5.5} stroke="#CBD5E1" strokeDasharray="4 2" strokeWidth={1} />
            {/* Zonas de color de fondo */}
            <ReferenceArea x1={0.5} x2={5.5} y1={5.5} y2={10.5} fill="#10B981" fillOpacity={0.05} />
            <ReferenceArea x1={5.5} x2={10.5} y1={5.5} y2={10.5} fill="#3B82F6" fillOpacity={0.05} />
            <ReferenceArea x1={0.5} x2={5.5} y1={0.5} y2={5.5}  fill="#94A3B8" fillOpacity={0.04} />
            <ReferenceArea x1={5.5} x2={10.5} y1={0.5} y2={5.5} fill="#EF4444" fillOpacity={0.05} />
            <Scatter data={plotData} shape={<CustomDot />} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ── SimuladorTab (main) ───────────────────────────────────────────────────────

const COLLAPSE_AT_DEFAULT = 75

export function SimuladorTab({ diagnosticId, summary, processes = [] }: SimuladorTabProps) {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [activeIds, setActiveIds]         = useState<Set<string>>(new Set())
  const [growthPercent, setGrowthPercent] = useState(0)
  const [result, setResult]               = useState<SimulationResult | null>(null)
  const [simulating, setSimulating]       = useState(false)
  const [loading, setLoading]             = useState(true)
  const [oppPanelOpen, setOppPanelOpen]     = useState(true)
  const [financialInsights, setFinancialInsights] = useState<Insight[]>([])
  const [insightsLoading, setInsightsLoading]     = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>()
  const { toast }   = useToast()

  const collapseAt = useMemo(() => {
    const vals = processes
      .map(p => p.growth_bottleneck_at_percent)
      .filter((v): v is number => v != null && v > 0)
    return vals.length > 0 ? Math.min(...vals) : COLLAPSE_AT_DEFAULT
  }, [processes])

  const baseline        = summary?.total_inefficiency_cost ?? 0
  const hoursWeekManual = summary?.hours_week_manual ?? 40
  const annualValue     = result?.totals.total_value ?? 0
  const isCrisis        = growthPercent >= collapseAt

  // Load financial insights
  useEffect(() => {
    insightsApi.get(diagnosticId)
      .then(({ data }) => setFinancialInsights((data.insights ?? []).filter(i => i.type === 'financial_leak')))
      .catch(() => {})
  }, [diagnosticId])

  const refreshFinancialInsights = async () => {
    setInsightsLoading(true)
    try {
      const { data } = await insightsApi.refresh(diagnosticId)
      setFinancialInsights((data.insights ?? []).filter(i => i.type === 'financial_leak'))
    } catch {
      toast('Error al generar el análisis financiero.', 'error')
    } finally {
      setInsightsLoading(false)
    }
  }

  // Load opportunities
  useEffect(() => {
    opportunitiesApi.list(diagnosticId).then(({ data }) => {
      setOpportunities(data)
      const autoActive = new Set(
        data
          .filter((o) => o.opportunity_type === 'quick_win' || o.priority_order === 1)
          .map((o) => o.id)
      )
      setActiveIds(autoActive)
      setLoading(false)
    }).catch(() => {
      setLoading(false)
      toast('Error al cargar las oportunidades del simulador. Recarga la página.', 'error')
    })
  }, [diagnosticId])

  // Debounced simulation
  useEffect(() => {
    if (loading) return
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      if (activeIds.size === 0) { setResult(null); return }
      setSimulating(true)
      try {
        const { data } = await opportunitiesApi.simulate(diagnosticId, [...activeIds], growthPercent)
        setResult(data)
      } finally {
        setSimulating(false)
      }
    }, 300)
    return () => clearTimeout(debounceRef.current)
  }, [activeIds, growthPercent, diagnosticId, loading])

  const toggleOpp = useCallback((id: string) => {
    setActiveIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }, [])

  const handleScenarioLoad = useCallback((ids: Set<string>, growth: number) => {
    setActiveIds(ids)
    setGrowthPercent(growth)
  }, [])

  const quickWins   = opportunities.filter((o) => o.opportunity_type === 'quick_win')
  const strategic   = opportunities.filter((o) => o.opportunity_type === 'strategic')
  const niceToHave  = opportunities.filter((o) => o.opportunity_type === 'nice_to_have')
  const t           = result?.totals

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-sm">Cargando simulador...</p>
        </div>
      </div>
    )
  }

  if (opportunities.length === 0) {
    return (
      <div className="p-8">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
          <EmptyState
            icon={<EmptyDataIcon />}
            title="No hay oportunidades configuradas"
            description="El administrador debe añadir oportunidades a este diagnóstico."
          />
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-5 overflow-auto">

      {/* ── Escenarios ── */}
      <ScenarioBar
        diagnosticId={diagnosticId}
        activeIds={activeIds}
        growthPercent={growthPercent}
        opportunityIds={opportunities.map(o => o.id)}
        onLoad={handleScenarioLoad}
      />

      {/* ── ZONA 1: Stress Test ── */}
      <StressHeader
        baseline={baseline}
        growthPercent={growthPercent}
        collapseAt={collapseAt}
        annualValue={annualValue}
        hoursWeekManual={hoursWeekManual}
        onGrowthChange={setGrowthPercent}
      />

      {/* ── ZONA 2: Gráfico de Divergencia ── */}
      {baseline > 0 && (
        <>
          <DivergenceChart
            baseline={baseline}
            annualValue={annualValue}
            currentGrowth={growthPercent}
            collapseAt={collapseAt}
            onGrowthChange={setGrowthPercent}
          />
          {/* FIX-5: disclaimer modelo de crecimiento */}
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5 -mt-2 px-1">
            <span>ℹ</span>
            Proyección ilustrativa — los coeficientes de escala son estimaciones genéricas independientes de los datos del cliente.
          </p>
        </>
      )}

      {/* ── Aviso de Colapso ── */}
      <AnimatePresence>
        {isCrisis && (
          <CollapseWarning
            growthPercent={growthPercent}
            collapseAt={collapseAt}
            hoursWeekManual={hoursWeekManual}
          />
        )}
      </AnimatePresence>

      {/* ── Contratar vs. Automatizar ── */}
      <ContratarPanel hoursWeekManual={hoursWeekManual} result={result} />

      {/* ── Divisor: la salida del túnel ── */}
      <div className="flex items-center gap-4 py-2">
        <div className="flex-1 h-px bg-gradient-to-r from-red-900/40 to-border-subtle" />
        <div className="flex items-center gap-2 bg-surface-0 border border-border-subtle rounded-full px-4 py-1.5 shadow-xs">
          <span className="text-emerald-500 text-sm">✦</span>
          <span className="text-xs font-semibold text-ink-secondary">La solución</span>
          <span className="text-emerald-500 text-sm">✦</span>
        </div>
        <div className="flex-1 h-px bg-gradient-to-l from-emerald-900/30 to-border-subtle" />
      </div>

      {/* ── KPI Strip (ROI de oportunidades) ── */}
      <div className={`flex gap-3 flex-wrap transition-opacity duration-200 ${simulating ? 'opacity-60' : ''}`}>
        <KpiChip label="Ahorro directo"    value={t?.annual_savings ?? 0}       format="currency" />
        <KpiChip label="Ingresos adicionales" value={t?.revenue_uplift ?? 0}      format="currency" />
        <KpiChip label="Fugas recuperadas"  value={t?.leakage_recovered ?? 0}   format="currency" />
        <KpiChip label="Inversión total"    value={t?.investment ?? 0}           format="currency" />
        <KpiChip label="Recuperación"       value={t?.payback_months ?? 0}       format="months" />
        <KpiChip label="ROI Año 1"         value={t?.roi_year1_percent ?? 0}     format="percent" highlighted />
      </div>

      {activeIds.size === 0 && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-700"
        >
          Activa al menos una oportunidad para calcular el ROI en tiempo real.
        </motion.div>
      )}

      {/* ── Diagnóstico Financiero IA ── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Diagnóstico Financiero IA</h3>
            <p className="text-xs text-slate-400 mt-0.5">Ineficiencias financieras detectadas automáticamente</p>
          </div>
          <button
            onClick={refreshFinancialInsights}
            disabled={insightsLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600 transition-colors disabled:opacity-50"
          >
            {insightsLoading ? (
              <span className="w-3 h-3 border border-slate-400 border-t-transparent rounded-full animate-spin" />
            ) : '↻'}
            {insightsLoading ? 'Analizando…' : financialInsights.length > 0 ? 'Actualizar' : 'Generar análisis'}
          </button>
        </div>
        {financialInsights.length > 0 ? (
          <ul className="divide-y divide-slate-50">
            {financialInsights.map((ins) => (
              <li key={ins.id} className="px-5 py-3.5 flex items-start gap-3">
                <span className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${
                  ins.severity === 'critical' ? 'bg-red-500' :
                  ins.severity === 'high'     ? 'bg-orange-400' : 'bg-yellow-400'
                }`} />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{ins.headline}</p>
                  <p className="text-xs text-slate-500 mt-0.5"
                    dangerouslySetInnerHTML={{ __html: ins.evidence.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }}
                  />
                </div>
                {ins.quantified_impact != null && ins.quantified_impact > 0 && (
                  <span className="ml-auto text-xs font-semibold text-red-600 shrink-0">
                    {formatCurrency(ins.quantified_impact)}/año
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-5 py-6 text-center text-sm text-slate-400">
            <p className="mb-2">No hay análisis financiero generado todavía.</p>
            <p className="text-xs">Pulsa "Generar análisis" para detectar ineficiencias financieras con IA.</p>
          </div>
        )}
      </div>

      {/* ── Matriz Impacto-Esfuerzo ── */}
      <ImpactEffortMatrix opportunities={opportunities} />

      {/* ── Grid: Oportunidades + Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Columna izquierda: oportunidades */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <button
              className="w-full px-4 py-3 border-b border-slate-100 flex items-center justify-between hover:bg-slate-50 transition-fast"
              onClick={() => setOppPanelOpen(v => !v)}
            >
              <div>
                <h3 className="font-semibold text-slate-800 text-sm text-left">Oportunidades</h3>
                <p className="text-[11px] text-slate-400 text-left">
                  {activeIds.size} de {opportunities.length} activas
                </p>
              </div>
              <span className="text-slate-400 text-sm">{oppPanelOpen ? '▲' : '▼'}</span>
            </button>

            <AnimatePresence initial={false}>
              {oppPanelOpen && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: 'auto' }}
                  exit={{ height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="p-3 space-y-2 max-h-[480px] overflow-y-auto">
                    {quickWins.length > 0 && (
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-emerald-600 font-semibold mb-1.5 px-1">Ganancias rápidas</p>
                        <div className="space-y-1.5">
                          {quickWins.map((o) => (
                            <OpportunityToggle key={o.id} opp={o} active={activeIds.has(o.id)} onToggle={() => toggleOpp(o.id)} />
                          ))}
                        </div>
                      </div>
                    )}
                    {strategic.length > 0 && (
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-blue-600 font-semibold mb-1.5 px-1 mt-2">Estratégicas</p>
                        <div className="space-y-1.5">
                          {strategic.map((o) => (
                            <OpportunityToggle key={o.id} opp={o} active={activeIds.has(o.id)} onToggle={() => toggleOpp(o.id)} />
                          ))}
                        </div>
                      </div>
                    )}
                    {niceToHave.length > 0 && (
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold mb-1.5 px-1 mt-2">Nice to Have</p>
                        <div className="space-y-1.5">
                          {niceToHave.map((o) => (
                            <OpportunityToggle key={o.id} opp={o} active={activeIds.has(o.id)} onToggle={() => toggleOpp(o.id)} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Columna derecha: charts de ROI */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="font-semibold text-slate-800 text-sm">Ahorro acumulado — 24 meses</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Verde = ahorro bruto acumulado · Azul = valor neto (tras inversión)
                </p>
              </div>
              <div className="flex items-center gap-3 text-[10px]">
                <div className="flex items-center gap-1">
                  <div className="w-3 h-1.5 rounded-full" style={{ background: colors.success }} />
                  <span className="text-slate-400">Ahorro</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-1.5 rounded-full" style={{ background: colors.accent }} />
                  <span className="text-slate-400">Neto</span>
                </div>
              </div>
            </div>
            <CumulativeChart data={result?.cumulative_24m ?? []} />
          </div>
          <HistoricalCostSection summary={summary} result={result} />
        </div>
      </div>

      {/* ── Money Slide ── */}
      <AnimatePresence>
        {result && result.rows.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            <MoneySlide result={result} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── CTA ── */}
      <AnimatePresence>
        {result && result.totals.total_value > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="bg-gradient-to-br from-primary via-primary-light to-[#2a4e7f] rounded-2xl p-10 text-white"
          >
            <div className="mb-8 text-center">
              <p className="label text-white/40 mb-3 tracking-widest">
                Valor total identificado con las oportunidades activas
              </p>
              <p className="text-5xl font-light tabular-nums text-white mb-2" style={{ letterSpacing: '-0.04em' }}>
                {formatCurrency(result.totals.total_value)}
                <span className="text-2xl font-light text-white/50 ml-1">/año</span>
              </p>
              <p className="text-white/40 text-xs">
                Payback: {formatPayback(result.totals.payback_months)} · ROI Año 1: {formatPercent(result.totals.roi_year1_percent, 0)}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              {NEXT_STEPS.map(({ step, title, desc }) => (
                <div key={step} className="bg-white/[0.08] rounded-xl p-5 border border-white/[0.12] backdrop-blur-sm">
                  <p className="label text-white/30 mb-2">PASO {step}</p>
                  <p className="font-medium text-white mb-1.5 text-sm">{title}</p>
                  <p className="text-white/50 text-xs leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="https://apralize.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white text-primary font-semibold px-8 py-3.5 rounded-xl hover:bg-blue-50 transition-normal text-sm shadow-lg"
              >
                Hablar con un consultor
                <span aria-hidden="true">→</span>
              </a>
              <p className="text-white/40 text-xs">Sin compromiso · Respuesta en menos de 24h</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  )
}
