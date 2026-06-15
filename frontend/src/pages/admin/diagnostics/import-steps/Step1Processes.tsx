import { useState } from 'react'
import type { AIExtractedProcess } from '@/types'
import { ConfidenceBadge } from '../import-shared/ConfidenceBadge'

const ENGINE_LABELS: Record<string, string> = {
  captacion: 'Captación', entrega: 'Entrega', soporte: 'Soporte',
}
const LAYER_LABELS: Record<string, string> = {
  external: 'Externo', intermediate: 'Intermedio', core: 'Core',
}
const TYPE_LABELS: Record<string, string> = {
  manual: 'Manual', semi_automated: 'Semi-automatizado', automated: 'Automatizado',
}

interface Props {
  processes: AIExtractedProcess[]
  onChange: (processes: AIExtractedProcess[]) => void
}

function ProcessCard({
  process,
  index,
  onChange,
  onDelete,
}: {
  process: AIExtractedProcess
  index: number
  onChange: (p: AIExtractedProcess) => void
  onDelete: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(process)

  const set = (key: keyof AIExtractedProcess) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const val = e.target.type === 'number'
        ? (e.target.value === '' ? null : Number(e.target.value))
        : (e.target.tagName === 'SELECT' && e.target.value === '' ? null : e.target.value)
      setDraft((d) => ({ ...d, [key]: val }))
    }

  const save = () => { onChange(draft); setEditing(false) }
  const cancel = () => { setDraft(process); setEditing(false) }

  if (editing) {
    return (
      <div className="border-2 border-[#3B82F6] rounded-xl p-4 bg-blue-50/40">
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div className="col-span-2">
            <label className="text-xs text-slate-500 mb-1 block">Nombre del proceso *</label>
            <input className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.name} onChange={set('name')} />
          </div>
          <div className="col-span-2">
            <label className="text-xs text-slate-500 mb-1 block">Descripción</label>
            <textarea className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6] resize-none h-20" value={draft.description ?? ''} onChange={set('description')} />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Motor</label>
            <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.engine ?? ''} onChange={set('engine')}>
              <option value="">— Sin asignar —</option>
              <option value="captacion">Captación</option>
              <option value="entrega">Entrega</option>
              <option value="soporte">Soporte</option>
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1 block">Tipo</label>
            <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.process_type ?? ''} onChange={set('process_type')}>
              <option value="">— Sin asignar —</option>
              <option value="manual">Manual</option>
              <option value="semi_automated">Semi-automatizado</option>
              <option value="automated">Automatizado</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Horas/semana</label>
            <input type="number" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.total_hours_week ?? ''} onChange={set('total_hours_week')} />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Personas involucradas</label>
            <input type="number" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.people_involved ?? ''} onChange={set('people_involved')} />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Errores/incidencias por mes (cantidad)</label>
            <input type="number" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.error_rate_monthly ?? ''} onChange={set('error_rate_monthly')} />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Coste por error (€/incidencia)</label>
            <input type="number" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.avg_error_cost ?? ''} onChange={set('avg_error_cost')} />
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={cancel} className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900">Cancelar</button>
          <button onClick={save} className="px-4 py-1.5 bg-[#3B82F6] text-white text-sm rounded-lg hover:bg-blue-700">Guardar</button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors cursor-pointer group"
      onClick={() => setEditing(true)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs text-slate-400 font-mono">#{index + 1}</span>
            <h3 className="font-semibold text-slate-800 text-sm break-words">{process.name}</h3>
            <ConfidenceBadge level={process.confidence} />
          </div>
          {process.description && (
            <p className="text-xs text-slate-500 mb-2 line-clamp-2">{process.description}</p>
          )}
          <div className="flex flex-wrap gap-2 text-xs">
            {process.engine && (
              <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded">{ENGINE_LABELS[process.engine]}</span>
            )}
            {process.layer && (
              <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{LAYER_LABELS[process.layer]}</span>
            )}
            {process.process_type && (
              <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded">{TYPE_LABELS[process.process_type]}</span>
            )}
            {process.total_hours_week != null ? (
              <span className="bg-orange-50 text-orange-700 px-2 py-0.5 rounded">{process.total_hours_week}h/sem</span>
            ) : (
              <span className="bg-red-50 text-red-600 px-2 py-0.5 rounded font-medium" title="Sin horas/semana → coste anual será 0€. Haz clic para editar.">Sin horas/sem → 0€</span>
            )}
            {process.people_involved != null && (
              <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{process.people_involved} personas</span>
            )}
            {process.error_rate_monthly != null && process.avg_error_cost == null && (
              <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-medium" title="Hay errores registrados pero sin coste por error → coste de errores será 0€. Haz clic para editar.">Coste/error sin definir</span>
            )}
            {process.error_rate_monthly == null && (
              <span className="bg-slate-50 text-slate-400 px-2 py-0.5 rounded" title="Sin errores registrados → el coste de incidencias no se calculará.">Sin errores definidos</span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1.5">
            {process.steps.length} paso{process.steps.length !== 1 ? 's' : ''} · {process.data_flows.length} flujo{process.data_flows.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); setEditing(true) }}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded"
            title="Editar"
          >
            ✏️
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete() }}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
            title="Eliminar"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  )
}

export function Step1Processes({ processes, onChange }: Props) {
  const update = (i: number, p: AIExtractedProcess) => {
    const next = [...processes]
    next[i] = p
    onChange(next)
  }
  const remove = (i: number) => onChange(processes.filter((_, idx) => idx !== i))
  const acceptAll = () => {} // already accepted — just visual cue

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-800">{processes.length}</span> proceso{processes.length !== 1 ? 's' : ''} extraído{processes.length !== 1 ? 's' : ''}. Haz clic en cualquier tarjeta para editar.
        </p>
        {processes.length > 0 && (
          <button
            onClick={acceptAll}
            className="text-xs text-[#3B82F6] hover:text-blue-700 font-medium"
          >
            ✓ Aceptar todos
          </button>
        )}
      </div>
      {processes.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-8">No se extrajeron procesos. Puedes añadirlos manualmente desde el editor.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {processes.map((p, i) => (
            <ProcessCard key={p.name} process={p} index={i} onChange={(upd) => update(i, upd)} onDelete={() => remove(i)} />
          ))}
        </div>
      )}
    </div>
  )
}
