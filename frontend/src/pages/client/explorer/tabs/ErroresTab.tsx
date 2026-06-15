import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { processesApi, heatmapApi } from '@/api/apiClient'
import type { ProcessFlowData, ProcessStepRich, Process, HeatmapPerson } from '@/types'
import { formatCurrency } from '@/utils/format'
import { EmptyState } from '@/components/ui/EmptyState'
import { useToast } from '@/components/ui/ToastContext'
import { ErrorCascade } from '@/components/charts/ErrorCascade'

interface ErroresTabProps {
  diagnosticId: string
  processes: Process[]
}

interface RiskStep {
  step: ProcessStepRich
  processName: string
  riskScore: number
  riskTypes: string[]
}

export function ErroresTab({ diagnosticId, processes }: ErroresTabProps) {
  const [riskSteps, setRiskSteps] = useState<RiskStep[]>([])
  const [spofPersons, setSpofPersons] = useState<HeatmapPerson[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    if (processes.length === 0) { setLoading(false); return }

    Promise.all([
      ...processes.map((p) => processesApi.getFull(p.id)),
      heatmapApi.get(diagnosticId),
    ]).then((results) => {
      const heatmapResult = results[results.length - 1] as Awaited<ReturnType<typeof heatmapApi.get>>
      const processResults = results.slice(0, -1) as Awaited<ReturnType<typeof processesApi.getFull>>[]

      setSpofPersons(heatmapResult.data.persons.filter((p) => p.is_only_person))

      const steps: RiskStep[] = []
      processResults.forEach((res, idx) => {
        const pd = res.data as ProcessFlowData
        pd.steps?.forEach((step) => {
          const riskTypes: string[] = []
          if (step.is_single_point_of_failure) riskTypes.push('SPOF')
          if (step.is_bottleneck) riskTypes.push('Cuello de botella')
          if (step.is_error_prone) riskTypes.push('Propenso a errores')
          if (riskTypes.length > 0) {
            steps.push({
              step,
              processName: processes[idx].name,
              riskScore:
                (step.is_single_point_of_failure ? 3 : 0) +
                (step.is_bottleneck ? 2 : 0) +
                (step.is_error_prone ? 1 : 0),
              riskTypes,
            })
          }
        })
      })

      steps.sort((a, b) => b.riskScore - a.riskScore)
      setRiskSteps(steps)
      setLoading(false)
    }).catch(() => {
      setLoading(false)
      toast('Error al analizar la cascada de riesgos. Recarga la página.', 'error')
    })
  }, [diagnosticId, processes])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-sm">Analizando cascada de riesgos...</p>
        </div>
      </div>
    )
  }

  const spofSteps = riskSteps.filter((r) => r.step.is_single_point_of_failure)
  const bottleneckSteps = riskSteps.filter((r) => r.step.is_bottleneck)
  const errorSteps = riskSteps.filter((r) => r.step.is_error_prone)

  return (
    <div className="p-6 space-y-6 overflow-auto">
      {/* Cascada de errores por proceso */}
      <ErrorCascade processes={processes} />

      {/* KPI row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-50 border border-red-200 rounded-2xl p-5"
        >
          <p className="text-xs text-red-600 uppercase tracking-wide mb-1">Puntos únicos de fallo</p>
          <p className="text-3xl font-bold text-red-700">{spofSteps.length}</p>
          <p className="text-xs text-red-500 mt-1">pasos sin respaldo</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="bg-orange-50 border border-orange-200 rounded-2xl p-5"
        >
          <p className="text-xs text-orange-600 uppercase tracking-wide mb-1">Cuellos de botella</p>
          <p className="text-3xl font-bold text-orange-700">{bottleneckSteps.length}</p>
          <p className="text-xs text-orange-500 mt-1">pasos que frenan el flujo</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
          className="bg-yellow-50 border border-yellow-200 rounded-2xl p-5"
        >
          <p className="text-xs text-yellow-600 uppercase tracking-wide mb-1">Propensos a errores</p>
          <p className="text-3xl font-bold text-yellow-700">{errorSteps.length}</p>
          <p className="text-xs text-yellow-500 mt-1">pasos con alto riesgo operativo</p>
        </motion.div>
      </div>

      {/* SPOF Persons */}
      {spofPersons.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-red-50 border border-red-200 rounded-2xl p-5"
        >
          <h3 className="font-semibold text-red-800 mb-3">Personas SPOF — Riesgo de dependencia crítica</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {spofPersons.map((p) => (
              <div key={p.key} className="bg-white rounded-xl border border-red-200 p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center text-white font-bold text-sm">
                    {(p.name ?? '?')[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.role ?? '—'}</p>
                  </div>
                </div>
                <div className="bg-red-50 rounded-lg px-3 py-2 text-xs text-red-700 mb-2">
                  Única persona ejecutando tareas críticas. Su ausencia paralizaría el proceso.
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{p.total_hours_week.toFixed(0)}h/sem</span>
                  {p.hourly_cost > 0 && (
                    <span className="text-red-500 font-medium">
                      {formatCurrency(p.hourly_cost * p.total_hours_week * 52)}/año
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Risk cascade */}
      {riskSteps.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800">Cascada de riesgos — Pasos críticos</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Ordenados por puntuación de riesgo (SPOF=3, Cuello botella=2, Error propenso=1)
            </p>
          </div>

          <div className="divide-y divide-slate-50">
            {riskSteps.map(({ step, processName, riskScore, riskTypes }, i) => {
              const scoreColor =
                riskScore >= 5 ? 'bg-red-600' :
                riskScore >= 4 ? 'bg-red-500' :
                riskScore >= 3 ? 'bg-orange-500' :
                riskScore >= 2 ? 'bg-amber-500' : 'bg-yellow-400'

              const tagColors: Record<string, string> = {
                'SPOF': 'bg-red-100 text-red-600',
                'Cuello de botella': 'bg-orange-100 text-orange-600',
                'Propenso a errores': 'bg-yellow-100 text-yellow-700',
              }

              return (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="px-6 py-4 flex items-start gap-4 hover:bg-slate-50 transition-colors"
                >
                  {/* Risk score */}
                  <div className="shrink-0 text-center">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm ${scoreColor}`}>
                      {riskScore}
                    </div>
                    <p className="text-[9px] text-slate-400 mt-0.5 text-center">riesgo</p>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="text-sm font-semibold text-slate-800">{step.name}</p>
                      <span className="text-xs text-slate-400">en {processName}</span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      {riskTypes.map((rt) => (
                        <span key={rt} className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${tagColors[rt] ?? 'bg-slate-100 text-slate-500'}`}>
                          {rt}
                        </span>
                      ))}
                    </div>

                    {step.description && (
                      <p className="text-xs text-slate-400">{step.description}</p>
                    )}

                    {(step.to_be_is_automated || step.to_be_is_eliminated) && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                        <span className="text-emerald-600 font-medium">
                          Objetivo: {step.to_be_is_automated ? 'Automatizar' : 'Eliminar'}
                        </span>
                        {step.to_be_description && (
                          <span className="text-slate-400">— {step.to_be_description}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Time info */}
                  {step.avg_duration_minutes != null && (
                    <div className="shrink-0 text-right text-xs text-slate-400">
                      <p>{step.avg_duration_minutes}min</p>
                      <p>por ejecución</p>
                    </div>
                  )}
                </motion.div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
          <EmptyState
            title="Sin riesgos críticos detectados"
            description="No hay pasos SPOF, cuellos de botella ni pasos propensos a errores en los procesos registrados."
          />
        </div>
      )}
    </div>
  )
}
