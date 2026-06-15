import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip,
  ReferenceLine, Cell, ResponsiveContainer, LabelList,
} from 'recharts'
import { heatmapApi } from '@/api/apiClient'
import type { HeatmapData, HeatmapPerson, HeatmapTask } from '@/types'
import { formatCurrency } from '@/utils/format'
import { EmptyState, EmptyDataIcon } from '@/components/ui/EmptyState'
import { useToast } from '@/components/ui/ToastContext'
import { useCountUp } from '@/hooks/useCountUp'

interface PersonasTabProps {
  diagnosticId: string
}

// ── Color helpers ──────────────────────────────────────────────────────────────

function cellColor(hours: number, maxHours: number, task: HeatmapTask, person: HeatmapPerson): string {
  if (hours === 0) return '#F1F5F9'
  const intensity = 0.28 + (hours / maxHours) * 0.72
  if (task.is_single_point_of_failure && person.is_only_person) return `rgba(239,68,68,${intensity})`
  if (task.to_be_is_eliminated) return `rgba(148,163,184,${intensity})`
  if (task.to_be_is_automated) return `rgba(16,185,129,${intensity})`
  if (task.is_bottleneck) return `rgba(249,115,22,${intensity})`
  if (task.is_error_prone) return `rgba(245,158,11,${intensity})`
  return `rgba(59,130,246,${intensity})`
}

function capacityColor(pct: number): string {
  if (pct >= 85) return '#EF4444'
  if (pct >= 60) return '#F59E0B'
  return '#10B981'
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function CircleRing({ percent, color, size = 52 }: { percent: number; color: string; size?: number }) {
  const r     = (size - 8) / 2
  const circ  = 2 * Math.PI * r
  const dash  = Math.min(percent, 100) / 100 * circ
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F1F5F9" strokeWidth={4} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={4}
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
      />
    </svg>
  )
}

function CapacityBar({ hours }: { hours: number }) {
  const pct   = Math.min(hours / 40 * 100, 100)
  const color = capacityColor(pct)
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">Carga registrada</span>
        <span className="text-[10px] font-bold" style={{ color }}>{Math.round(pct)}%</span>
      </div>
      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="h-full rounded-full"
          style={{ background: color }}
        />
      </div>
      <p className="text-[9px] text-slate-400 mt-0.5">{hours.toFixed(0)}h / 40h ref.</p>
    </div>
  )
}

function RiskIndex({ personKey, cells, tasks }: {
  personKey: string
  cells: { person_key: string; task_id: string; hours_week: number }[]
  tasks: HeatmapTask[]
}) {
  const myCells = cells.filter(c => c.person_key === personKey)
  const total   = myCells.reduce((s, c) => s + c.hours_week, 0)
  if (total === 0) return null

  // Usar Set para evitar doble-contabilización de pasos con múltiples flags de riesgo
  const riskyTaskIds = new Set(
    myCells
      .filter(c => {
        const t = tasks.find(t => t.id === c.task_id)
        return t?.is_single_point_of_failure || t?.is_bottleneck || t?.is_error_prone
      })
      .map(c => c.task_id)
  )
  const riskyH  = myCells.filter(c => riskyTaskIds.has(c.task_id)).reduce((s, c) => s + c.hours_week, 0)
  const riskPct = Math.round((riskyH / total) * 100)

  const color = riskPct >= 60 ? '#EF4444' : riskPct >= 30 ? '#F59E0B' : '#10B981'
  return (
    <span
      className="text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none"
      style={{ background: color + '20', color }}
    >
      {riskPct}% riesgo
    </span>
  )
}

// ── Person Card ────────────────────────────────────────────────────────────────

function PersonCard({
  person, index, cells, tasks,
}: {
  person: HeatmapPerson
  index: number
  cells: HeatmapData['cells']
  tasks: HeatmapTask[]
}) {
  const annualCost  = person.hourly_cost > 0 ? person.hourly_cost * person.total_hours_week * 52 : 0
  const dailyImpact = person.hourly_cost > 0 ? person.hourly_cost * person.total_hours_week / 5  : 0
  const autoColor   = person.automatable_percent >= 50 ? '#10B981' : person.automatable_percent >= 25 ? '#F59E0B' : '#94A3B8'
  const capacityPct = Math.min(person.total_hours_week / 40 * 100, 100)

  const isSPOF = person.is_only_person

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={isSPOF ? {
        opacity: 1,
        y: 0,
        boxShadow: [
          '0 0 0 1px rgba(239,68,68,0.25), 0 4px 20px rgba(239,68,68,0.08)',
          '0 0 0 2px rgba(239,68,68,0.55), 0 4px 28px rgba(239,68,68,0.20)',
          '0 0 0 1px rgba(239,68,68,0.25), 0 4px 20px rgba(239,68,68,0.08)',
        ],
      } : {
        opacity: 1,
        y: 0,
        boxShadow: '0 1px 4px rgba(15,23,42,0.06), 0 4px 12px rgba(15,23,42,0.04)',
      }}
      transition={isSPOF
        ? { opacity: { duration: 0.3, delay: index * 0.06 }, y: { duration: 0.3, delay: index * 0.06 }, boxShadow: { duration: 2.6, repeat: Infinity, delay: index * 0.3 } }
        : { duration: 0.3, delay: index * 0.06 }
      }
      className={`bg-white rounded-2xl border p-5 flex flex-col gap-4 ${
        isSPOF ? 'border-red-200' : 'border-slate-100'
      }`}
    >
      {/* Card header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center text-white text-base font-black shrink-0 ${
              isSPOF
                ? 'bg-gradient-to-br from-red-500 to-red-700'
                : 'bg-gradient-to-br from-[#1E3A5F] to-[#3B82F6]'
            }`}
          >
            {(person.name ?? '?')[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-800 break-words leading-tight">{person.name}</p>
            <p className="text-[11px] text-slate-400 break-words">{person.role ?? '—'}</p>
          </div>
        </div>
        {isSPOF ? (
          <span className="shrink-0 text-[9px] font-black px-2 py-1 rounded-full bg-red-600 text-white tracking-wider leading-none">
            SPOF
          </span>
        ) : annualCost > 0 ? (
          <span className="shrink-0 text-[10px] font-bold text-slate-500 tabular-nums">
            {formatCurrency(annualCost)}/año
          </span>
        ) : (
          // FIX-3: persona sin coste/hora — mostrar badge en lugar de €0 silencioso
          <span className="shrink-0 text-[9px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">
            Sin coste/hora
          </span>
        )}
      </div>

      {/* Metrics row: circle ring + capacity */}
      <div className="flex items-center gap-4">
        {/* Automatable ring */}
        <div className="relative shrink-0">
          <CircleRing percent={person.automatable_percent} color={autoColor} size={52} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[9px] font-black leading-none" style={{ color: autoColor }}>
              {Math.round(person.automatable_percent)}%
            </span>
            <span className="text-[7px] text-slate-400 leading-none mt-0.5">auto</span>
          </div>
        </div>
        {/* Capacity bar */}
        <div className="flex-1 min-w-0">
          <CapacityBar hours={person.total_hours_week} />
        </div>
      </div>

      {/* Risk index */}
      <div className="flex items-center justify-between">
        <RiskIndex personKey={person.key} cells={cells} tasks={tasks} />
        <span className="text-[10px] text-slate-400">{person.total_hours_week.toFixed(0)}h/sem</span>
      </div>

      {/* SPOF daily impact box */}
      {isSPOF && dailyImpact > 0 && (
        <div className="bg-red-50 border border-red-100 rounded-xl p-3 mt-auto">
          <p className="text-[9px] uppercase tracking-widest text-red-400 font-semibold mb-1">
            Si sale hoy
          </p>
          <p className="text-lg font-black text-red-600 leading-none tabular-nums" style={{ letterSpacing: '-0.03em' }}>
            {formatCurrency(dailyImpact)}<span className="text-xs font-normal text-red-400">/día</span>
          </p>
          <p className="text-[9px] text-red-400 mt-0.5">de procesos paralizados</p>
        </div>
      )}

      {/* Annual cost for non-SPOF (with hourly_cost) */}
      {!isSPOF && annualCost > 0 && (
        <div className="bg-slate-50 rounded-xl p-3 mt-auto">
          <p className="text-[9px] uppercase tracking-widest text-slate-400 font-medium mb-0.5">Coste anual</p>
          <p className="text-base font-black text-slate-700 tabular-nums">{formatCurrency(annualCost)}</p>
        </div>
      )}
    </motion.div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

export function PersonasTab({ diagnosticId }: PersonasTabProps) {
  const [data,    setData]    = useState<HeatmapData | null>(null)
  const [loading, setLoading] = useState(true)
  const [hovered, setHovered] = useState<{ pk: string; tid: string } | null>(null)
  const [tooltip, setTooltip] = useState<{ x: number; y: number; content: string } | null>(null)
  const tableRef = useRef<HTMLDivElement>(null)
  const { toast } = useToast()

  useEffect(() => {
    heatmapApi.get(diagnosticId)
      .then(({ data: d }) => { setData(d); setLoading(false) })
      .catch(() => {
        setLoading(false)
        toast('Error al cargar el análisis de personas. Recarga la página.', 'error')
      })
  }, [diagnosticId])

  // Hooks must be called before any early returns
  const spofs            = data?.persons.filter(p => p.is_only_person) ?? []
  const totalDailyImpact = spofs.reduce((s, p) =>
    s + (p.hourly_cost > 0 ? p.hourly_cost * p.total_hours_week / 5 : 0), 0)
  const animatedDailyImpact = useCountUp(totalDailyImpact, 1400)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-sm">Cargando inteligencia de capital humano...</p>
        </div>
      </div>
    )
  }
  if (!data || data.persons.length === 0) {
    return (
      <EmptyState
        icon={<EmptyDataIcon />}
        title="Sin datos de personas"
        description="No hay personas registradas en este diagnóstico."
      />
    )
  }

  const maxHours = Math.max(...data.cells.map(c => c.hours_week), 1)
  const getCell  = (pk: string, tid: string) => data.cells.find(c => c.person_key === pk && c.task_id === tid)

  return (
    <div className="p-6 space-y-6 overflow-auto">

      {/* ── 1. SPOF Alert Banner ─────────────────────────────────────────── */}
      {spofs.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-red-900/20 overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)' }}
        >
          {/* Red accent bar at top */}
          <div className="h-1 bg-gradient-to-r from-red-600 via-red-500 to-red-700" />

          <div className="px-6 py-5 flex items-center gap-6 flex-wrap">
            {/* Ping dot + label */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="relative flex h-3 w-3">
                <motion.span
                  className="absolute inline-flex h-full w-full rounded-full bg-red-400"
                  animate={{ scale: [1, 2.2, 1], opacity: [0.8, 0, 0.8] }}
                  transition={{ duration: 1.8, repeat: Infinity }}
                />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
              </span>
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-red-400 font-semibold">
                  Alerta de Resiliencia Operativa
                </p>
                <p className="text-sm font-bold text-white mt-0.5">
                  {spofs.length} punto{spofs.length > 1 ? 's' : ''} único{spofs.length > 1 ? 's' : ''} de fallo detectado{spofs.length > 1 ? 's' : ''}
                </p>
              </div>
            </div>

            {/* Daily impact KPI */}
            {totalDailyImpact > 0 && (
              <div className="shrink-0 border-l border-white/10 pl-6">
                <p className="text-[10px] uppercase tracking-widest text-red-400 font-semibold mb-0.5">
                  Impacto si salen hoy
                </p>
                <p className="text-2xl font-black text-red-400 tabular-nums leading-none" style={{ letterSpacing: '-0.04em' }}>
                  {formatCurrency(animatedDailyImpact)}
                  <span className="text-sm font-normal text-red-500">/día</span>
                </p>
                <p className="text-[9px] text-slate-500 mt-0.5">de procesos paralizados</p>
              </div>
            )}

            {/* SPOF person chips */}
            <div className="flex flex-wrap gap-2 ml-auto">
              {spofs.map(p => (
                <span
                  key={p.key}
                  className="flex items-center gap-1.5 bg-red-900/40 border border-red-700/40 text-red-300 text-xs px-3 py-1.5 rounded-full font-medium"
                >
                  <span className="w-5 h-5 rounded-full bg-red-700 flex items-center justify-center text-[9px] font-black text-white shrink-0">
                    {(p.name ?? '?')[0].toUpperCase()}
                  </span>
                  {p.name}
                  {p.role && <span className="text-red-500">· {p.role}</span>}
                </span>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* ── 2. Person Cards ─────────────────────────────────────────────── */}
      <div>
        <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold mb-4">
          Capital Humano — {data.persons.length} persona{data.persons.length !== 1 ? 's' : ''}
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {data.persons.map((p, i) => (
            <PersonCard
              key={p.key}
              person={p}
              index={i}
              cells={data.cells}
              tasks={data.tasks}
            />
          ))}
        </div>
      </div>

      {/* ── 3. Utilization Chart ────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold mb-1">
          Utilización de personas
        </p>
        <p className="text-sm font-semibold text-slate-700 mb-5">
          Carga semanal por persona — rojo: no automatizable · verde: automatizable
        </p>
        <ResponsiveContainer width="100%" height={Math.max(160, data.persons.length * 44)}>
          <BarChart
            layout="vertical"
            data={data.persons.map(p => ({
              name: (p.name ?? '?').split(' ')[0],
              nonAuto: Math.round(p.total_hours_week * (1 - p.automatable_percent / 100)),
              auto:    Math.round(p.total_hours_week * (p.automatable_percent / 100)),
              total:   p.total_hours_week,
              isOver:  p.total_hours_week > 40,
            }))}
            margin={{ top: 4, right: 48, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 9, fill: '#94A3B8' }} tickFormatter={v => `${v}h`} domain={[0, 'dataMax + 4']} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} width={72} />
            <RechartTooltip
              contentStyle={{ background: '#1E293B', border: 'none', borderRadius: 8, fontSize: 11 }}
              labelStyle={{ color: '#94A3B8', marginBottom: 4 }}
              formatter={(val: number, name: string) => [
                `${val}h`,
                name === 'nonAuto' ? 'Manual (no automatizable)' : 'Automatizable',
              ]}
            />
            <ReferenceLine x={40} stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="4 2"
              label={{ value: '40h', position: 'right', fontSize: 9, fill: '#F59E0B' }}
            />
            <Bar dataKey="nonAuto" stackId="a" fill="#EF4444" radius={[0, 0, 0, 0]} isAnimationActive>
              {data.persons.map((p) => (
                <Cell key={p.key} fill={p.total_hours_week > 40 ? '#DC2626' : '#EF4444'} />
              ))}
            </Bar>
            <Bar dataKey="auto" stackId="a" fill="#10B981" radius={[3, 3, 0, 0]} isAnimationActive>
              <LabelList
                dataKey="total"
                position="right"
                formatter={(v: number) => `${v.toFixed(0)}h`}
                style={{ fontSize: 9, fill: '#64748B' }}
              />
              {data.persons.map((p) => (
                <Cell key={p.key} fill={p.total_hours_week > 40 ? '#059669' : '#10B981'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="flex items-center gap-5 mt-4 text-[10px] text-slate-400">
          <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm bg-red-500 inline-block" /> Manual (riesgo)</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm bg-emerald-500 inline-block" /> Automatizable</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-amber-400 inline-block border-dashed border-t" /> Jornada 40h</span>
          <span className="flex items-center gap-1.5"><span className="text-red-600 font-bold">■</span> Sobrecargado</span>
        </div>
      </div>

      {/* ── 4. Heatmap Matrix ───────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

        {/* Header */}
        <div
          className="px-6 py-5 border-b border-slate-100"
          style={{ background: 'linear-gradient(to right, #FAFBFC, #F8FAFC)' }}
        >
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h3 className="font-black text-slate-800 text-base tracking-tight">
                Matriz de Riesgo Operativo
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Capital Humano × Procesos · Intensidad = horas/semana · cada columna es un paso numerado
              </p>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-3 flex-wrap">
              {[
                { color: 'rgba(239,68,68,0.65)',  label: 'SPOF' },
                { color: 'rgba(249,115,22,0.65)', label: 'Cuello' },
                { color: 'rgba(245,158,11,0.65)', label: 'Errores' },
                { color: 'rgba(16,185,129,0.65)', label: 'Auto' },
                { color: 'rgba(59,130,246,0.65)', label: 'Normal' },
                { color: '#F1F5F9',               label: '—', border: true },
              ].map(({ color, label, border }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <div
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ background: color, border: border ? '1px solid #CBD5E1' : 'none' }}
                  />
                  <span className="text-[10px] text-slate-400 font-medium">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Matrix table — columnas numeradas */}
        <div className="overflow-x-auto px-5 pt-5 pb-1 relative" ref={tableRef}>
          {/* Tooltip */}
          {tooltip && (
            <div
              className="pointer-events-none absolute z-50 rounded-xl px-3.5 py-2.5 shadow-2xl max-w-[260px] text-xs leading-relaxed"
              style={{
                left: tooltip.x + 8,
                top: tooltip.y - 56,
                background: '#0F172A',
                color: '#F8FAFC',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              {tooltip.content}
            </div>
          )}

          <table className="text-xs border-separate" style={{ borderSpacing: 4 }}>
            <thead>
              <tr>
                <th className="text-left pr-5 pb-3 text-slate-500 font-semibold min-w-[148px] text-[11px] align-bottom">
                  Persona
                </th>
                {data.tasks.map((task, idx) => (
                  <th key={task.id} className="pb-1 align-bottom" style={{ width: 34, minWidth: 34 }}>
                    <div className="flex flex-col items-center gap-1">
                      {/* Flag dots */}
                      <div className="flex items-center justify-center gap-0.5 h-3">
                        {task.is_single_point_of_failure && (
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                        )}
                        {task.is_bottleneck && (
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                        )}
                        {task.is_error_prone && (
                          <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 shrink-0" />
                        )}
                      </div>
                      {/* Step number */}
                      <span className="text-[11px] font-black text-slate-400 tabular-nums leading-none">
                        {idx + 1}
                      </span>
                    </div>
                  </th>
                ))}
                <th className="pb-3 text-[10px] text-slate-400 font-semibold pl-3 align-bottom text-left whitespace-nowrap">
                  Índice
                </th>
              </tr>
            </thead>
            <tbody>
              {data.persons.map((person) => (
                <tr key={person.key}>
                  <td className="pr-5 py-0.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-white text-[10px] font-black shrink-0 ${
                          person.is_only_person
                            ? 'bg-gradient-to-br from-red-500 to-red-700'
                            : 'bg-gradient-to-br from-[#1E3A5F] to-[#3B82F6]'
                        }`}
                      >
                        {(person.name ?? '?')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-700 leading-tight whitespace-nowrap">
                          {person.name}
                        </p>
                        {person.role && (
                          <p className="text-[9px] text-slate-400 leading-tight whitespace-nowrap">{person.role}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  {data.tasks.map((task) => {
                    const cell       = getCell(person.key, task.id)
                    const hours      = cell?.hours_week ?? 0
                    const isHov      = hovered?.pk === person.key && hovered?.tid === task.id
                    const isSPOFCell = task.is_single_point_of_failure && person.is_only_person && hours > 0
                    return (
                      <td
                        key={task.id}
                        onMouseEnter={(e) => {
                          setHovered({ pk: person.key, tid: task.id })
                          if (hours > 0 && tableRef.current) {
                            const rect   = tableRef.current.getBoundingClientRect()
                            const tdRect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                            setTooltip({
                              x: tdRect.left - rect.left + tdRect.width / 2,
                              y: tdRect.top  - rect.top,
                              content: `${person.name} · ${task.name}\n${hours.toFixed(1)}h/sem${
                                person.hourly_cost > 0
                                  ? ` · ${formatCurrency(hours * person.hourly_cost * 52)}/año`
                                  : ''
                              }`,
                            })
                          }
                        }}
                        onMouseLeave={() => { setHovered(null); setTooltip(null) }}
                        style={{
                          position: 'relative',
                          width: 34,
                          height: 32,
                          backgroundColor: cellColor(hours, maxHours, task, person),
                          borderRadius: 6,
                          cursor: hours > 0 ? 'pointer' : 'default',
                          outline: isHov ? '2px solid #3B82F6' : 'none',
                          outlineOffset: 1,
                          transition: 'outline 0.1s',
                        }}
                      >
                        {isSPOFCell && (
                          <motion.div
                            style={{
                              position: 'absolute', inset: 0, borderRadius: 6,
                              background: 'rgba(239,68,68,0.28)',
                              pointerEvents: 'none',
                            }}
                            animate={{ opacity: [0.35, 0.85, 0.35] }}
                            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                          />
                        )}
                        {hours > 0 && (
                          <div className="w-full h-full flex items-center justify-center relative">
                            <span className="text-[8px] font-black text-white drop-shadow">
                              {hours < 10 ? hours.toFixed(1) : Math.round(hours)}
                            </span>
                          </div>
                        )}
                      </td>
                    )
                  })}
                  <td className="pl-3 py-0.5">
                    <RiskIndex personKey={person.key} cells={data.cells} tasks={data.tasks} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Índice de pasos — referencia numerada debajo de la matriz */}
        <div className="border-t border-slate-100 px-6 py-6">
          <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold mb-4">
            Índice de pasos
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-3">
            {data.tasks.map((task, idx) => (
              <div key={task.id} className="flex items-start gap-2.5 min-w-0">
                <span className="text-xs font-black text-slate-300 shrink-0 w-5 text-right tabular-nums pt-px">
                  {idx + 1}
                </span>
                <div className="flex items-start gap-1.5 min-w-0">
                  {(task.is_single_point_of_failure || task.is_bottleneck || task.is_error_prone) && (
                    <div className="flex gap-0.5 shrink-0 pt-1.5">
                      {task.is_single_point_of_failure && <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />}
                      {task.is_bottleneck && <span className="w-2 h-2 rounded-full bg-orange-400 shrink-0" />}
                      {task.is_error_prone && <span className="w-2 h-2 rounded-full bg-yellow-400 shrink-0" />}
                    </div>
                  )}
                  <span className="text-[13px] text-slate-600 leading-snug">{task.name}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
