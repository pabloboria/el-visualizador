import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { leakagesApi, overlapsApi } from '@/api/apiClient'
import type { RevenueLeakage, ProcessOverlap, Process } from '@/types'
import { formatCurrency } from '@/utils/format'
import { EmptyState } from '@/components/ui/EmptyState'
import { useToast } from '@/components/ui/ToastContext'
import { RevenueFunnel } from '@/components/charts/RevenueFunnel'

interface FugasTabProps {
  diagnosticId: string
  processes: Process[]
}

const CATEGORY_LABEL: Record<string, string> = {
  unbilled_hours: 'Horas no facturadas',
  lost_leads: 'Leads perdidos',
  lost_renewals: 'Renovaciones perdidas',
  uncollected: 'Impagos',
  unbilled_services: 'Servicios no facturados',
  uncontrolled_discounts: 'Descuentos no controlados',
}

const CATEGORY_COLOR: Record<string, string> = {
  unbilled_hours: '#3B82F6',
  lost_leads: '#EF4444',
  lost_renewals: '#F59E0B',
  uncollected: '#8B5CF6',
  unbilled_services: '#10B981',
  uncontrolled_discounts: '#F97316',
}

const CATEGORY_ABBR: Record<string, string> = {
  unbilled_hours: 'H',
  lost_leads: 'L',
  lost_renewals: 'R',
  uncollected: 'C',
  unbilled_services: 'S',
  uncontrolled_discounts: 'D',
}

const OVERLAP_LABEL: Record<string, string> = {
  task_overlap: 'Tarea duplicada',
  data_overlap: 'Dato duplicado',
  broken_chain: 'Cadena rota',
}

export function FugasTab({ diagnosticId, processes }: FugasTabProps) {
  const [leakages, setLeakages] = useState<RevenueLeakage[]>([])
  const [overlaps, setOverlaps] = useState<ProcessOverlap[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    Promise.all([
      leakagesApi.list(diagnosticId),
      overlapsApi.list(diagnosticId),
    ]).then(([{ data: l }, { data: o }]) => {
      setLeakages(l)
      setOverlaps(o)
      setLoading(false)
    }).catch(() => {
      setLoading(false)
      toast('Error al cargar las fugas de ingreso. Recarga la página.', 'error')
    })
  }, [diagnosticId])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-sm">Cargando análisis de fugas...</p>
        </div>
      </div>
    )
  }

  const totalAnnual = leakages.reduce((s, l) => s + Number(l.annual_amount ?? 0), 0)
  // Recuperable conservador: solo cuenta fugas con recovery_percentage definido
  const totalRecoverable = leakages
    .filter((l) => l.is_recoverable && l.recovery_percentage != null)
    .reduce((s, l) => s + Number(l.annual_amount ?? 0) * (Number(l.recovery_percentage) / 100), 0)
  // Recuperable optimista: asume 100% para las que no tienen porcentaje definido
  const totalRecoverableOptimistic = leakages
    .filter((l) => l.is_recoverable)
    .reduce((s, l) => s + Number(l.annual_amount ?? 0) * (Number(l.recovery_percentage ?? 100) / 100), 0)
  const overlapAnnualCost = overlaps.reduce((s, o) => s + Number(o.combined_annual_cost ?? 0), 0)
  const hasAssumedRecovery = leakages.some(l => l.is_recoverable && l.recovery_percentage == null)

  const sorted = [...leakages].sort((a, b) => Number(b.annual_amount ?? 0) - Number(a.annual_amount ?? 0))

  const getProcessName = (id: string | null) =>
    processes.find((p) => p.id === id)?.name ?? 'Proceso desconocido'

  return (
    <div className="p-6 space-y-6 overflow-auto">
      {/* KPI row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-br from-red-500 to-orange-500 rounded-2xl p-5 text-white"
        >
          <p className="text-xs opacity-80 uppercase tracking-wide mb-1">Fuga anual detectada</p>
          <p className="text-3xl font-bold tabular-nums">{formatCurrency(totalAnnual)}</p>
          <p className="text-xs opacity-70 mt-1">{leakages.length} fugas identificadas</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5"
        >
          <p className="text-xs text-emerald-600 uppercase tracking-wide mb-1">Potencial recuperable</p>
          <p className="text-3xl font-bold tabular-nums text-emerald-700">{formatCurrency(totalRecoverable)}</p>
          {hasAssumedRecovery ? (
            <p className="text-xs text-amber-600 mt-1 font-medium">
              Hasta {formatCurrency(totalRecoverableOptimistic)} asumiendo 100% — añade el % real en cada fuga
            </p>
          ) : (
            <p className="text-xs text-emerald-500 mt-1">Aplicando los porcentajes de recuperación definidos</p>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
          className="bg-amber-50 border border-amber-200 rounded-2xl p-5"
        >
          <p className="text-xs text-amber-600 uppercase tracking-wide mb-1">Solapamientos detectados</p>
          <p className="text-3xl font-bold tabular-nums text-amber-700">{overlaps.length}</p>
          <p className="text-xs text-amber-500 mt-1">{formatCurrency(overlapAnnualCost)} coste combinado</p>
        </motion.div>
      </div>

      {/* Embudo visual de fugas */}
      {sorted.length > 0 ? (
        <RevenueFunnel leakages={sorted} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
          <EmptyState
            title="Sin fugas de ingreso registradas"
            description="No hay fugas de ingreso en este diagnóstico."
          />
        </div>
      )}

      {/* Detalle de fugas — tabla */}
      {sorted.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800">Detalle de fugas</h3>
          </div>
          <div className="divide-y divide-slate-50">
            {sorted.map((l, i) => {
              const amount = Number(l.annual_amount ?? 0)
              const cat = l.category ?? 'unbilled_hours'
              return (
                <motion.div
                  key={l.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="px-6 py-4 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ background: CATEGORY_COLOR[cat] ?? '#94A3B8' }}
                    >
                      {CATEGORY_ABBR[cat] ?? 'F'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                        <span className="text-sm font-medium text-slate-800">{l.name}</span>
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                          {CATEGORY_LABEL[cat] ?? cat}
                        </span>
                        {l.is_recoverable && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full font-medium">
                            recuperable {l.recovery_percentage != null ? `${l.recovery_percentage}%` : ''}
                          </span>
                        )}
                      </div>
                      {l.evidence && (
                        <p className="text-[11px] text-slate-400 italic">"{l.evidence}"</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-red-500 tabular-nums">{formatCurrency(amount)}/año</p>
                    {l.monthly_amount != null && (
                      <p className="text-xs text-slate-400">{formatCurrency(l.monthly_amount)}/mes</p>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
          <div className="px-6 py-4 bg-red-50 border-t border-red-100 flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-red-800">Total fuga anual</span>
              {totalRecoverable > 0 && (
                <span className="ml-3 text-xs text-emerald-600 font-medium">
                  → {formatCurrency(totalRecoverable)} recuperable
                </span>
              )}
            </div>
            <span className="text-xl font-bold text-red-600 tabular-nums">{formatCurrency(totalAnnual)}</span>
          </div>
        </div>
      )}

      {/* Process Overlaps */}
      {overlaps.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800">Solapamientos entre procesos</h3>
            <p className="text-xs text-slate-400 mt-0.5">Trabajo duplicado y cadenas rotas detectadas entre procesos</p>
          </div>

          <div className="divide-y divide-slate-50">
            {overlaps.map((o, i) => {
              const overlapType = o.overlap_type ?? 'broken_chain'
              const typeColors: Record<string, string> = {
                task_overlap: 'bg-orange-100 text-orange-600',
                data_overlap: 'bg-blue-100 text-blue-600',
                broken_chain: 'bg-red-100 text-red-600',
              }

              return (
                <motion.div
                  key={o.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="px-6 py-4 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${typeColors[overlapType]}`}>
                        {OVERLAP_LABEL[overlapType] ?? overlapType}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 mb-1">{o.description ?? 'Sin descripción'}</p>
                    <p className="text-xs text-slate-400">
                      {getProcessName(o.process_a_id)} ↔ {getProcessName(o.process_b_id)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {o.combined_annual_cost != null && (
                      <p className="text-sm font-bold text-orange-500">
                        {formatCurrency(o.combined_annual_cost)}/año
                      </p>
                    )}
                    {o.combined_hours_week != null && (
                      <p className="text-xs text-slate-400">{o.combined_hours_week}h/sem</p>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>

          {/* Overlaps total */}
          {overlapAnnualCost > 0 && (
            <div className="px-6 py-3 bg-amber-50 border-t border-amber-100 flex justify-between items-center">
              <span className="text-xs font-medium text-amber-700">Total coste solapamientos</span>
              <span className="font-bold text-amber-600 text-sm">{formatCurrency(overlapAnnualCost)}/año</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
