import { useState } from 'react'
import { motion } from 'framer-motion'
import type { AIExtractionResult, AIImportConfirmResult } from '@/types'

interface Props {
  data: AIExtractionResult
  confirming: boolean
  result: AIImportConfirmResult | null
  error?: string | null
  onConfirm: () => void
  onClose: () => void
}

function QualityPanel({ data }: { data: AIExtractionResult }) {
  const [notesExpanded, setNotesExpanded] = useState(false)

  const numericFields = ['total_hours_week', 'people_involved', 'error_rate_monthly', 'avg_cycle_time_hours', 'volume_per_period'] as const
  const incompleteProcesses = data.processes.filter(p => {
    const filled = numericFields.filter(f => p[f] != null).length
    return filled < 3
  })

  const hasContradictions = data.extraction_notes?.includes('CONTRADICCIÓN') ?? false
  const hasIncomplete = data.extraction_notes?.includes('INCOMPLETO') ?? false
  const hasRanges = data.extraction_notes?.includes('RANGO') ?? false
  const hasSuperficial = data.extraction_notes?.includes('SUPERFICIAL') ?? false

  const isClean = !hasContradictions && !hasIncomplete && incompleteProcesses.length === 0

  return (
    <div className="rounded-xl border overflow-hidden">
      <div className={`px-4 py-3 flex items-center gap-2 ${isClean ? 'bg-emerald-50 border-emerald-200' : hasContradictions ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}>
        <span className="inline-block w-3 h-3 rounded-full flex-shrink-0" style={{ background: isClean ? '#10B981' : hasContradictions ? '#EF4444' : '#F59E0B' }} />
        <div className="flex-1 min-w-0">
          {isClean && <p className="text-sm font-medium text-emerald-800">Extracción completa</p>}
          {!isClean && (
            <div className="flex flex-col gap-0.5">
              {hasContradictions && <p className="text-xs font-medium text-red-800">Se detectaron contradicciones en la transcripción</p>}
              {(hasIncomplete || incompleteProcesses.length > 0) && (
                <p className="text-xs text-amber-800">
                  {incompleteProcesses.length > 0 ? `${incompleteProcesses.length} proceso${incompleteProcesses.length > 1 ? 's' : ''} con datos incompletos` : 'Datos incompletos detectados'} — se recomienda revisar
                </p>
              )}
              {hasRanges && <p className="text-xs text-amber-700">Se usaron promedios para rangos numéricos</p>}
              {hasSuperficial && <p className="text-xs text-amber-700">Procesos con descripción superficial detectados</p>}
            </div>
          )}
        </div>
      </div>
      {data.extraction_notes && (
        <div className="border-t border-slate-100">
          <button
            onClick={() => setNotesExpanded(v => !v)}
            className="w-full px-4 py-2 text-left text-xs text-slate-500 hover:bg-slate-50 flex items-center gap-1"
          >
            <span>{notesExpanded ? '▲' : '▼'}</span>
            {notesExpanded ? 'Ocultar' : 'Ver'} notas de la IA
          </button>
          {notesExpanded && (
            <div className="px-4 pb-3 text-xs text-slate-600 bg-slate-50 leading-relaxed whitespace-pre-wrap">
              {data.extraction_notes}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function Step4Confirm({ data, confirming, result, error, onConfirm, onClose }: Props) {
  const totalSteps = data.processes.reduce((sum, p) => sum + p.steps.length, 0)
  const totalFlows = data.processes.reduce((sum, p) => sum + p.data_flows.length, 0)

  if (result) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-4 py-6"
      >
        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-2xl">✓</div>
        <h3 className="font-bold text-slate-800 text-lg">¡Importación completada!</h3>
        <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
          {[
            ['Procesos', result.processes_created],
            ['Pasos', result.steps_created],
            ['Flujos de datos', result.data_flows_created],
            ['Herramientas', result.applications_created],
            ['Oportunidades', result.opportunities_created],
            ['Fugas de ingresos', result.leakages_created],
            ['Entrevistas', result.interviews_created],
          ].filter(([, v]) => (v as number) > 0).map(([label, value]) => (
            <div key={label as string} className="bg-slate-50 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-[#1E3A5F]">{value as number}</div>
              <div className="text-xs text-slate-500">{label as string}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 text-center">
          Los insights de IA se generarán automáticamente en segundo plano.
        </p>
        <button
          onClick={onClose}
          className="px-6 py-2.5 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#2a4f7c] transition-colors"
        >
          Ir al diagnóstico
        </button>
      </motion.div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-slate-600">
        Revisa el resumen antes de importar. Toda la información se guardará en el diagnóstico actual.
      </p>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Procesos', value: data.processes.length, color: 'bg-blue-50 text-blue-700' },
          { label: 'Pasos', value: totalSteps, color: 'bg-purple-50 text-purple-700' },
          { label: 'Flujos de datos', value: totalFlows, color: 'bg-slate-100 text-slate-700' },
          { label: 'Herramientas', value: data.applications.length, color: 'bg-orange-50 text-orange-700' },
          { label: 'Oportunidades', value: data.opportunities.length, color: 'bg-green-50 text-green-700' },
          { label: 'Fugas de ingresos', value: data.leakages.length, color: 'bg-red-50 text-red-700' },
          { label: 'Entrevistados', value: data.interviews.length, color: 'bg-indigo-50 text-indigo-700' },
        ].map(({ label, value, color }) => (
          <div key={label} className={`rounded-xl p-3 text-center ${color}`}>
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-xs mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      <QualityPanel data={data} />

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          <span className="font-medium">Error al importar:</span> {error}
        </div>
      )}

      {confirming ? (
        <div className="flex flex-col items-center gap-3 py-6">
          <div className="w-8 h-8 rounded-full border-4 border-[#3B82F6] border-t-transparent animate-spin" />
          <p className="text-sm text-slate-500">Guardando en base de datos...</p>
        </div>
      ) : (
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm text-slate-600 hover:text-slate-900"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={data.processes.length === 0 && data.opportunities.length === 0 && data.leakages.length === 0}
            className="px-6 py-2.5 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#2a4f7c] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            ✓ Importar todo
          </button>
        </div>
      )}
    </div>
  )
}
