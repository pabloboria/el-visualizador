import { useState, useMemo } from 'react'
import type { AIExtractedProcess, AIExtractedStep, AIExtractedDataFlow, AIExtractedStepPerson, ProcessFlowData, ProcessStepRich, DataFlow } from '@/types'
import { ProcessFlow } from '@/components/flow/ProcessFlow'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

interface Props {
  processes: AIExtractedProcess[]
  onChange: (processes: AIExtractedProcess[]) => void
}

const inputCls = 'w-full px-2.5 py-1.5 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-[#3B82F6]'

// ── Converter: AIExtractedProcess → ProcessFlowData ───────────────────────────
// Uses fake IDs with encoded position so we can map back on edit
function stepId(pi: number, si: number) { return `wizard-${pi}-${si}` }
function procId(pi: number)              { return `wizard-proc-${pi}` }

function aiStepToRich(step: AIExtractedStep, si: number, pi: number): ProcessStepRich {
  return {
    id: stepId(pi, si),
    process_id: procId(pi),
    step_order: si + 1,
    name: step.name,
    description: step.description ?? null,
    is_manual: step.is_manual ?? true,
    is_decision_point: !!step.is_decision_point,
    is_bottleneck: !!step.is_bottleneck,
    is_error_prone: !!step.is_error_prone,
    is_single_point_of_failure: !!step.is_single_point_of_failure,
    avg_duration_minutes: step.avg_duration_minutes ?? null,
    wait_time_minutes: step.wait_time_minutes ?? null,
    input_data: null,
    output_data: null,
    to_be_is_manual: null,
    to_be_is_automated: !!step.to_be_is_automated,
    to_be_is_eliminated: !!step.to_be_is_eliminated,
    to_be_duration_minutes: step.to_be_duration_minutes ?? null,
    to_be_description: step.to_be_description ?? null,
    position_x: 0,
    position_y: 0,
    created_at: '',
    persons: (step.persons ?? []).map((p) => ({
      id: '',
      step_id: '',
      person_name: p.person_name ?? '',
      person_role: p.person_role ?? '',
      hourly_cost: p.hourly_cost ?? null,
      hours_week_on_step: p.hours_week_on_step ?? null,
      is_only_person: p.is_only_person ?? false,
      notes: null,
    })),
    applications: [],
  }
}

function aiFlowToDataFlow(flow: AIExtractedDataFlow, fi: number, pi: number): DataFlow {
  return {
    id: `wizard-flow-${pi}-${fi}`,
    process_id: procId(pi),
    from_step_id: flow.from_step_index != null ? stepId(pi, flow.from_step_index) : null,
    to_step_id:   flow.to_step_index   != null ? stepId(pi, flow.to_step_index)   : null,
    data_name: flow.data_name ?? null,
    is_manual_transfer: flow.is_manual_transfer ?? true,
    is_duplicate_entry: flow.is_duplicate_entry ?? false,
    transfer_method: flow.transfer_method ?? null,
    latency_hours: flow.latency_hours ?? null,
    error_risk: flow.error_risk ?? null,
    notes: null,
    created_at: '',
  }
}

function toFlowData(proc: AIExtractedProcess, pi: number): ProcessFlowData {
  return {
    id: procId(pi),
    diagnostic_id: 'wizard',
    name: proc.name,
    description: proc.description ?? null,
    engine: proc.engine ?? null,
    layer: proc.layer ?? null,
    process_type: proc.process_type ?? null,
    frequency: proc.frequency ?? null,
    volume_per_period: proc.volume_per_period ?? null,
    total_hours_week: proc.total_hours_week ?? null,
    people_involved: proc.people_involved ?? null,
    error_rate_monthly: proc.error_rate_monthly ?? null,
    avg_error_cost: proc.avg_error_cost ?? null,
    avg_cycle_time_hours: proc.avg_cycle_time_hours ?? null,
    target_hours_week: proc.target_hours_week ?? null,
    target_error_rate_monthly: null,
    target_cycle_time_hours: null,
    target_people_involved: proc.target_people_involved ?? null,
    target_process_type: proc.target_process_type ?? null,
    annual_cost_hours: null,
    annual_cost_errors: null,
    annual_cost_opportunity: null,
    total_annual_cost: null,
    customer_wait_days: proc.customer_wait_days ?? null,
    customer_impact_description: proc.customer_impact_description ?? null,
    customer_abandonment_rate: null,
    customer_cost_per_abandonment: null,
    growth_bottleneck_at_percent: null,
    growth_extra_cost_description: null,
    position_x: 0,
    position_y: 0,
    is_priority: false,
    priority_order: null,
    created_at: '',
    updated_at: '',
    steps: proc.steps.map((s, si) => aiStepToRich(s, si, pi)),
    data_flows: proc.data_flows.map((f, fi) => aiFlowToDataFlow(f, fi, pi)),
  }
}

// ── Edit panel ────────────────────────────────────────────────────────────────
function StepEditPanel({
  step, onSave, onCancel, onDelete,
}: {
  step: AIExtractedStep
  onSave: (s: AIExtractedStep) => void
  onCancel: () => void
  onDelete: () => void
}) {
  const [draft, setDraft] = useState<AIExtractedStep>(step)

  const set = (key: keyof AIExtractedStep) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const val = e.target.type === 'checkbox'
        ? (e.target as HTMLInputElement).checked
        : e.target.type === 'number'
        ? (e.target.value === '' ? null : Number(e.target.value))
        : e.target.value
      setDraft((d) => ({ ...d, [key]: val }))
    }

  return (
    <div className="border-2 border-[#3B82F6] rounded-xl p-4 bg-white shadow-sm">
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-2xs font-bold uppercase tracking-widest text-[#3B82F6]">Editando paso</span>
          <div className="flex items-center gap-2">
            <button
              onClick={onDelete}
              className="text-xs text-red-400 hover:text-red-600 px-2 py-1 hover:bg-red-50 rounded"
            >
              Eliminar
            </button>
            <button onClick={onCancel} className="text-slate-400 hover:text-slate-600 text-lg leading-none">✕</button>
          </div>
        </div>
        <p className="text-sm font-semibold text-[#1E3A5F] leading-snug line-clamp-2" title={step.name}>
          {step.name}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <label className="text-xs text-slate-500 block mb-0.5">Nombre *</label>
          <input className={inputCls} value={draft.name} onChange={set('name')} />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Duración (min)</label>
          <input type="number" className={inputCls} value={draft.avg_duration_minutes ?? ''} onChange={set('avg_duration_minutes')} />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Espera (min)</label>
          <input type="number" className={inputCls} value={draft.wait_time_minutes ?? ''} onChange={set('wait_time_minutes')} />
        </div>
        <div className="col-span-2">
          <p className="text-xs font-medium text-slate-500 mb-1">Estado actual</p>
          <div className="flex flex-wrap gap-3">
            {([
              ['is_manual', 'Manual'],
              ['is_bottleneck', 'Cuello de botella'],
              ['is_error_prone', 'Propenso a error'],
              ['is_decision_point', 'Punto de decisión'],
              ['is_single_point_of_failure', 'Punto único de fallo'],
            ] as const).map(([flag, label]) => (
              <label key={flag} className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={!!draft[flag]} onChange={set(flag)} className="rounded" />
                <span className="text-xs text-slate-600">{label}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="col-span-2 border-t border-slate-100 pt-2">
          <p className="text-xs font-medium text-slate-500 mb-1">Estado objetivo</p>
          <div className="flex flex-wrap gap-3 mb-2">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={!!draft.to_be_is_automated} onChange={set('to_be_is_automated')} className="rounded" />
              <span className="text-xs text-slate-600">Se automatizará</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={!!draft.to_be_is_eliminated} onChange={set('to_be_is_eliminated')} className="rounded" />
              <span className="text-xs text-slate-600">Se eliminará</span>
            </label>
          </div>
          {draft.to_be_is_automated && (
            <div className="mb-2">
              <label className="text-xs text-slate-500 block mb-0.5">Duración objetivo (min)</label>
              <input type="number" className={inputCls} value={draft.to_be_duration_minutes ?? ''} onChange={set('to_be_duration_minutes')} />
            </div>
          )}
          <div>
            <label className="text-xs text-slate-500 block mb-0.5">Descripción futura</label>
            <textarea className={`${inputCls} resize-none`} rows={2}
              value={draft.to_be_description ?? ''} onChange={set('to_be_description')} />
          </div>
        </div>
      </div>
      {/* Personas que realizan este paso */}
      {draft.persons && draft.persons.length > 0 && (
        <div className="col-span-2 border-t border-slate-100 pt-2 mt-1">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Personas en este paso</p>
          <div className="flex flex-col gap-2">
            {draft.persons.map((person, idx) => (
              <div key={idx} className="bg-slate-50 rounded-lg p-2">
                <p className="text-xs font-medium text-slate-700 mb-1.5">
                  {person.person_name ?? 'Sin nombre'}{person.person_role ? ` · ${person.person_role}` : ''}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-400 block mb-0.5">Coste/hora (€)</label>
                    <input
                      type="number" min={0} step={0.5}
                      className={`${inputCls} bg-white`}
                      placeholder="ej: 21"
                      value={person.hourly_cost ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value)
                        const updated: AIExtractedStepPerson[] = draft.persons!.map((p, i) =>
                          i === idx ? { ...p, hourly_cost: val } : p
                        )
                        setDraft((d) => ({ ...d, persons: updated }))
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-0.5">Horas/semana en este paso</label>
                    <input
                      type="number" min={0} step={0.5}
                      className={`${inputCls} bg-white`}
                      value={person.hours_week_on_step ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value)
                        const updated: AIExtractedStepPerson[] = draft.persons!.map((p, i) =>
                          i === idx ? { ...p, hours_week_on_step: val } : p
                        )
                        setDraft((d) => ({ ...d, persons: updated }))
                      }}
                    />
                  </div>
                </div>
                {person.hourly_cost == null && (
                  <p className="text-xs text-amber-600 mt-1">Sin coste/hora → usará €21/h por defecto</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex gap-2 justify-end mt-3">
        <button onClick={onCancel} className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900">Cancelar</button>
        <button
          onClick={() => onSave(draft)}
          className="px-4 py-1.5 bg-[#3B82F6] text-white text-xs rounded-lg hover:bg-blue-700"
        >
          Guardar cambios
        </button>
      </div>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────
export function Step2StepsAndFlows({ processes, onChange }: Props) {
  const [selectedPi, setSelectedPi] = useState(0)
  const [editing, setEditing] = useState<{ pi: number; si: number } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const currentProc = processes[selectedPi]

  const flowData = useMemo(
    () => toFlowData(currentProc, selectedPi),
    [currentProc, selectedPi]
  )

  const editingStep = editing != null
    ? processes[editing.pi]?.steps[editing.si] ?? null
    : null

  const handleNodeEdit = (richStep: ProcessStepRich) => {
    // Decode IDs: wizard-{pi}-{si}
    const match = richStep.id.match(/^wizard-(\d+)-(\d+)$/)
    if (!match) return
    const pi = Number(match[1])
    const si = Number(match[2])
    setEditing({ pi, si })
  }

  const saveStep = (step: AIExtractedStep) => {
    if (!editing) return
    onChange(processes.map((p, pi) =>
      pi !== editing.pi ? p : {
        ...p,
        steps: p.steps.map((s, si) => si === editing.si ? step : s),
      }
    ))
    setEditing(null)
  }

  const deleteStep = () => {
    if (!editing) return
    onChange(processes.map((p, pi) =>
      pi !== editing.pi ? p : {
        ...p,
        steps: p.steps
          .filter((_, si) => si !== editing.si)
          .map((s, si) => ({ ...s, step_order: si + 1 })),
      }
    ))
    setEditing(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-600">
        Mapa de proceso extraído por la IA. Haz clic en un paso para editarlo.
      </p>

      {/* Process tabs — pills si ≤3, dropdown si >3 */}
      {processes.length > 1 && (
        processes.length > 3 ? (
          <select
            value={selectedPi}
            onChange={(e) => { setSelectedPi(Number(e.target.value)); setEditing(null) }}
            className="w-full px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#1E3A5F]"
          >
            {processes.map((p, pi) => (
              <option key={pi} value={pi}>{p.name}</option>
            ))}
          </select>
        ) : (
          <div className="flex gap-1">
            {processes.map((p, pi) => (
              <button
                key={pi}
                onClick={() => { setSelectedPi(pi); setEditing(null) }}
                className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
                  selectedPi === pi
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        )
      )}

      {/* Diagram + edit panel side by side */}
      <div
        className="flex gap-3"
        style={{ height: 'calc(92vh - 280px)', minHeight: 340 }}
      >
        {/* Flow diagram */}
        <div className="flex-1 border border-slate-200 rounded-xl overflow-hidden min-w-0">
          <ProcessFlow
            key={`${selectedPi}-${JSON.stringify(currentProc.steps.map(s => s.name))}`}
            processData={flowData}
            mode="asis"
            editable={true}
            onNodeEdit={handleNodeEdit}
            interactive={true}
            fitViewPadding={0.18}
            fitViewMaxZoom={0.65}
          />
        </div>

        {/* Edit panel — slides in on the right */}
        {editingStep && editing ? (
          <div className="w-72 flex-shrink-0 overflow-y-auto">
            <StepEditPanel
              key={`${editing.pi}-${editing.si}`}
              step={editingStep}
              onSave={saveStep}
              onCancel={() => setEditing(null)}
              onDelete={() => setConfirmDelete(true)}
            />
          </div>
        ) : (
          <div className="w-56 flex-shrink-0 flex flex-col items-center justify-center text-center gap-2 border border-dashed border-slate-200 rounded-xl bg-slate-50/50 p-4">
            <p className="text-xs text-slate-400 leading-relaxed">
              Haz clic en cualquier nodo del diagrama para editarlo
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar paso"
        message={`¿Eliminar "${editingStep?.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar paso"
        onConfirm={() => { setConfirmDelete(false); deleteStep() }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
