import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { companiesApi, diagnosticsApi, processesApi, opportunitiesApi, authApi, usersApi, interviewsApi } from '@/api/apiClient'
import type { Company, Diagnostic, Process, PresentationStep, User, Opportunity, Interview } from '@/types'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { SmartImportWizard } from '../diagnostics/SmartImportWizard'
import { useToast } from '@/components/ui/ToastContext'
import { EmptyState, EmptyDataIcon } from '@/components/ui/EmptyState'
import { useBrandingStore } from '@/store/brandingStore'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'

// ─── Constants ────────────────────────────────────────────────────────────────

const inputClass = 'w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent'

const COMPANY_BLANK = {
  name: '', sector: '', employees_count: '', annual_revenue: '',
  location: '', website: '', contact_name: '', contact_role: '',
  contact_email: '', contact_phone: '', notes: '',
  logo_url: '', primary_color: '#1E3A5F', accent_color: '#3B82F6',
}

const DIAG_BLANK = {
  name: '',
  status: 'draft' as Diagnostic['status'],
  executive_summary: '',
  opening_hook: '',
  mandate_description: '',
  start_date: '',
  end_date: '',
}

const STATUS_OPTIONS = [
  { value: 'draft',       label: 'Borrador' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'completed',   label: 'Completado' },
  { value: 'presented',   label: 'Presentado' },
]

const STEP_DEFS: Record<string, { label: string; abbr: string; color: string }> = {
  hook:        { label: 'Hook de apertura',     abbr: 'HK', color: '#3B82F6' },
  mandate:     { label: 'El mandato',           abbr: 'MD', color: '#1E3A5F' },
  ops_canvas:  { label: 'Ops Canvas',           abbr: 'OC', color: '#8B5CF6' },
  process:     { label: 'Mapa de proceso',      abbr: 'PR', color: '#10B981' },
  heatmap:     { label: 'Análisis de personas', abbr: 'AN', color: '#F59E0B' },
  leakages:    { label: 'Fugas de ingreso',     abbr: 'FU', color: '#EF4444' },
  errors:      { label: 'Cascada de errores',   abbr: 'CA', color: '#F97316' },
  simulator:   { label: 'Simulador ROI',        abbr: 'SI', color: '#14B8A6' },
  money_slide: { label: 'Money Slide',          abbr: 'MS', color: '#22C55E' },
  close:       { label: 'Cierre',               abbr: 'CI', color: '#6366F1' },
}

// ─── ProcessMetricsModal ──────────────────────────────────────────────────────

function ProcessMetricsModal({
  process,
  onSave,
  onClose,
}: {
  process: Process
  onSave: () => void
  onClose: () => void
}) {
  const [form, setForm] = useState({
    name: process.name,
    description: process.description ?? '',
    engine: process.engine ?? '',
    layer: process.layer ?? '',
    process_type: process.process_type ?? '',
    frequency: process.frequency ?? '',
    total_hours_week: process.total_hours_week != null ? String(process.total_hours_week) : '',
    people_involved: process.people_involved != null ? String(process.people_involved) : '',
    error_rate_monthly: process.error_rate_monthly != null ? String(process.error_rate_monthly) : '',
    avg_error_cost: process.avg_error_cost != null ? String(process.avg_error_cost) : '',
    avg_cycle_time_hours: process.avg_cycle_time_hours != null ? String(process.avg_cycle_time_hours) : '',
    target_hours_week: process.target_hours_week != null ? String(process.target_hours_week) : '',
    target_people_involved: process.target_people_involved != null ? String(process.target_people_involved) : '',
    target_error_rate_monthly: process.target_error_rate_monthly != null ? String(process.target_error_rate_monthly) : '',
    target_cycle_time_hours: process.target_cycle_time_hours != null ? String(process.target_cycle_time_hours) : '',
    target_process_type: process.target_process_type ?? '',
  })
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const num = (v: string) => v === '' ? null : Number(v)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const negativeTargets = [
      { v: form.target_hours_week, label: 'Horas/semana objetivo' },
      { v: form.target_error_rate_monthly, label: 'Errores/mes objetivo' },
      { v: form.target_cycle_time_hours, label: 'Tiempo de ciclo objetivo' },
    ].find(f => f.v !== '' && Number(f.v) < 0)
    if (negativeTargets) {
      toast(`"${negativeTargets.label}" no puede ser negativo.`, 'error')
      setLoading(false)
      return
    }
    try {
      await processesApi.update(process.id, {
        name: form.name,
        description: form.description || null,
        engine: (form.engine || null) as Process['engine'],
        layer: (form.layer || null) as Process['layer'],
        process_type: (form.process_type || null) as Process['process_type'],
        frequency: form.frequency || null,
        total_hours_week: num(form.total_hours_week),
        people_involved: num(form.people_involved),
        error_rate_monthly: num(form.error_rate_monthly),
        avg_error_cost: num(form.avg_error_cost),
        avg_cycle_time_hours: num(form.avg_cycle_time_hours),
        target_hours_week: num(form.target_hours_week),
        target_people_involved: num(form.target_people_involved),
        target_error_rate_monthly: num(form.target_error_rate_monthly),
        target_cycle_time_hours: num(form.target_cycle_time_hours),
        target_process_type: (form.target_process_type || null) as Process['process_type'],
      })
      onSave()
    } catch {
      toast('Error al guardar las métricas del proceso. Inténtalo de nuevo.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-[#1E293B]">Editar proceso</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-lg leading-none">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-5">

          {/* Nombre */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
            <input required className={inputClass} value={form.name} onChange={set('name')} />
          </div>

          {/* Descripción */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Descripción</label>
            <textarea className={inputClass} rows={2} value={form.description} onChange={set('description')} />
          </div>

          {/* Clasificación */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Motor</label>
              <select className={inputClass} value={form.engine} onChange={set('engine')}>
                <option value="">— Sin asignar —</option>
                <option value="captacion">Captación</option>
                <option value="entrega">Entrega</option>
                <option value="soporte">Soporte</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Capa</label>
              <select className={inputClass} value={form.layer} onChange={set('layer')}>
                <option value="">— Sin asignar —</option>
                <option value="external">Externo</option>
                <option value="intermediate">Intermedio</option>
                <option value="core">Core</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tipo</label>
              <select className={inputClass} value={form.process_type} onChange={set('process_type')}>
                <option value="">— Sin asignar —</option>
                <option value="manual">Manual</option>
                <option value="semi_automated">Semi-automatizado</option>
                <option value="automated">Automatizado</option>
              </select>
            </div>
          </div>

          {/* Métricas AS-IS */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Métricas AS-IS</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Horas / semana</label>
                <input type="number" min="0" step="0.5" className={inputClass} value={form.total_hours_week} onChange={set('total_hours_week')} placeholder="ej: 20" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Personas involucradas</label>
                <input type="number" min="0" className={inputClass} value={form.people_involved} onChange={set('people_involved')} placeholder="ej: 3" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Errores / mes</label>
                <input type="number" min="0" step="0.1" className={inputClass} value={form.error_rate_monthly} onChange={set('error_rate_monthly')} placeholder="ej: 4" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Coste promedio por error (€)</label>
                <input type="number" min="0" className={inputClass} value={form.avg_error_cost} onChange={set('avg_error_cost')} placeholder="ej: 150" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tiempo de ciclo (horas)</label>
                <input type="number" min="0" step="0.5" className={inputClass} value={form.avg_cycle_time_hours} onChange={set('avg_cycle_time_hours')} placeholder="ej: 8" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Frecuencia</label>
                <select className={inputClass} value={form.frequency} onChange={set('frequency')}>
                  <option value="">— Sin asignar —</option>
                  <option value="diario">Diario</option>
                  <option value="semanal">Semanal</option>
                  <option value="mensual">Mensual</option>
                  <option value="trimestral">Trimestral</option>
                </select>
              </div>
            </div>
          </div>

          {/* Métricas TO-BE */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">Métricas TO-BE</p>
            <p className="text-xs text-slate-400 mb-3">Estado futuro objetivo — base para calcular el ahorro potencial</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Horas / semana objetivo</label>
                <input type="number" min="0" step="0.5" className={inputClass} value={form.target_hours_week} onChange={set('target_hours_week')} placeholder="ej: 6" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Personas objetivo</label>
                <input type="number" min="0" className={inputClass} value={form.target_people_involved} onChange={set('target_people_involved')} placeholder="ej: 2" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Errores / mes objetivo</label>
                <input type="number" min="0" step="0.1" className={inputClass} value={form.target_error_rate_monthly} onChange={set('target_error_rate_monthly')} placeholder="ej: 0.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tiempo de ciclo objetivo (h)</label>
                <input type="number" min="0" step="0.5" className={inputClass} value={form.target_cycle_time_hours} onChange={set('target_cycle_time_hours')} placeholder="ej: 8" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Tipo de proceso objetivo</label>
                <select className={inputClass} value={form.target_process_type} onChange={set('target_process_type')}>
                  <option value="">— Sin asignar —</option>
                  <option value="manual">Manual</option>
                  <option value="semi_automated">Semi-automatizado</option>
                  <option value="automated">Automatizado</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={loading}>Guardar</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── ClientUserModal ──────────────────────────────────────────────────────────

function ClientUserModal({
  companyId,
  onSave,
  onClose,
}: {
  companyId: string
  onSave: () => void
  onClose: () => void
}) {
  const [form, setForm] = useState({ email: '', password: '', full_name: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await authApi.register({
        email: form.email,
        password: form.password,
        full_name: form.full_name || undefined,
        role: 'client',
        company_id: companyId,
      })
      onSave()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg ?? 'Error al crear el usuario')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <h3 className="font-bold text-[#1E293B] mb-4">Crear acceso cliente</h3>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email *</label>
            <input
              type="email"
              required
              className={inputClass}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="cliente@empresa.com"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Contraseña *</label>
            <input
              type="password"
              required
              minLength={6}
              className={inputClass}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Mínimo 6 caracteres"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre (opcional)</label>
            <input
              type="text"
              className={inputClass}
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
              placeholder="Nombre del contacto"
            />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={loading}>Crear acceso</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── ProcessModal ─────────────────────────────────────────────────────────────

function ProcessModal({
  diagnosticId,
  onSave,
  onClose,
}: {
  diagnosticId: string
  onSave: () => void
  onClose: () => void
}) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await processesApi.create(diagnosticId, { name })
      onSave()
    } catch {
      toast('Error al crear el proceso. Inténtalo de nuevo.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <h3 className="font-bold text-[#1E293B] mb-4">Nuevo proceso</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre del proceso *</label>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Ej: Proceso de facturación"
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={loading}>Crear</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── PresentationStepsPanel ───────────────────────────────────────────────────

function PresentationStepsPanel({
  diagnosticId,
  processes,
  className = '',
}: {
  diagnosticId: string
  processes: Process[]
  className?: string
}) {
  const [steps, setSteps] = useState<PresentationStep[]>([])
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [openNote, setOpenNote] = useState<string | null>(null)
  const [showAddMenu, setShowAddMenu] = useState(false)

  useEffect(() => {
    diagnosticsApi.getPresentation(diagnosticId)
      .then(({ data }) => { setSteps((data.presentation_steps ?? []) as PresentationStep[]); setLoading(false) })
      .catch(() => setLoading(false))
  }, [diagnosticId])

  const save = async () => {
    setSaving(true)
    try {
      await diagnosticsApi.updatePresentation(diagnosticId, steps)
      toast('Slides guardados correctamente.', 'success')
    } catch {
      toast('Error al guardar los slides de presentación. Inténtalo de nuevo.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...steps]
    const target = idx + dir
    if (target < 0 || target >= next.length) return
    ;[next[idx], next[target]] = [next[target], next[idx]]
    setSteps(next.map((s, i) => ({ ...s, order: i + 1 })))
  }

  const remove = (idx: number) =>
    setSteps((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 })))

  const addStep = (type: string) => {
    const def = STEP_DEFS[type]
    setSteps((prev) => [
      ...prev,
      { id: `${Date.now()}`, type: type as PresentationStep['type'], title: def.label, order: prev.length + 1 },
    ])
    setShowAddMenu(false)
  }

  const updateNote = (idx: number, note: string) =>
    setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, consultant_note: note } : s))

  const updateProcessId = (idx: number, processId: string) =>
    setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, process_id: processId } : s))

  if (loading) return null

  return (
    <div className={`bg-white rounded-2xl border border-slate-100 shadow-sm ${className}`}>
      {/* Header separado — sin overflow-hidden para que el dropdown pueda salir */}
      <div className="relative flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div>
          <h3 className="font-semibold text-slate-800 text-sm">Slides de presentación</h3>
          <p className="text-xs text-slate-400 mt-0.5">Orden y notas de consultor para la presentación</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Button size="sm" variant="secondary" onClick={() => setShowAddMenu((v) => !v)}>+ Añadir</Button>
            {showAddMenu && (
              <div className="absolute right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl z-30 min-w-[200px] py-1">
                {Object.entries(STEP_DEFS).map(([type, def]) => (
                  <button key={type} onClick={() => addStep(type)}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-slate-50 flex items-center gap-2">
                    <span className="w-6 h-6 rounded flex items-center justify-center text-white text-[8px] font-bold flex-shrink-0"
                      style={{ background: def.color }}>{def.abbr}</span>
                    <span>{def.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button size="sm" loading={saving} onClick={save}>Guardar</Button>
        </div>
      </div>

      {/* Body con overflow clip solo en el área de contenido */}
      <div className="overflow-hidden rounded-b-2xl">
      {steps.length === 0 ? (
        <div className="p-6 text-center text-slate-400 text-sm">
          <p className="mb-1">No hay slides configurados.</p>
          <p className="text-xs">Usa "Añadir" para construir la presentación.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 divide-x divide-slate-50 border-t border-slate-50 overflow-y-auto max-h-80">
          {steps.map((step, idx) => {
            const def = STEP_DEFS[step.type] ?? { label: step.type, abbr: '??', color: '#94A3B8' }
            const isNoteOpen = openNote === step.id
            return (
              <li key={step.id} className="px-5 py-3 hover:bg-slate-50/50">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-0.5 pt-0.5">
                    <span className="text-[10px] text-slate-300 font-mono w-5 text-center">{idx + 1}</span>
                    <button onClick={() => move(idx, -1)} disabled={idx === 0}
                      className="text-slate-300 hover:text-slate-600 disabled:opacity-20 text-xs leading-none">▲</button>
                    <button onClick={() => move(idx, 1)} disabled={idx === steps.length - 1}
                      className="text-slate-300 hover:text-slate-600 disabled:opacity-20 text-xs leading-none">▼</button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-6 h-6 rounded flex items-center justify-center text-white text-[8px] font-bold flex-shrink-0"
                        style={{ background: def.color }}>{def.abbr}</span>
                      <span className="text-sm font-medium text-slate-800">{def.label}</span>
                    </div>
                    {step.type === 'process' && (
                      <select value={step.process_id ?? ''} onChange={(e) => updateProcessId(idx, e.target.value)}
                        className="w-full text-xs px-2 py-1 border border-slate-200 rounded-lg mb-1 focus:outline-none focus:ring-1 focus:ring-accent">
                        <option value="">Seleccionar proceso…</option>
                        {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    )}
                    <button onClick={() => setOpenNote(isNoteOpen ? null : step.id)}
                      className="text-[10px] text-[#3B82F6] hover:underline">
                      {isNoteOpen ? '▲ Ocultar nota' : '▼ Nota consultor'}{step.consultant_note ? ' ✓' : ''}
                    </button>
                    {isNoteOpen && (
                      <textarea rows={2} value={step.consultant_note ?? ''} onChange={(e) => updateNote(idx, e.target.value)}
                        placeholder="Nota visible solo para el consultor…"
                        className="mt-1 w-full text-xs px-2 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-accent resize-none" />
                    )}
                  </div>
                  <button onClick={() => remove(idx)} className="text-slate-300 hover:text-red-400 transition-colors text-sm mt-1 shrink-0">✕</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      </div>
    </div>
  )
}

// ─── OpportunityEditModal ─────────────────────────────────────────────────────

function OpportunityEditModal({
  opportunity,
  onSave,
  onClose,
}: {
  opportunity: Opportunity
  onSave: () => void
  onClose: () => void
}) {
  const [form, setForm] = useState({
    name: opportunity.name,
    description: opportunity.description ?? '',
    opportunity_type: opportunity.opportunity_type ?? '',
    impact_score: opportunity.impact_score != null ? String(opportunity.impact_score) : '',
    effort_score: opportunity.effort_score != null ? String(opportunity.effort_score) : '',
    estimated_weeks: opportunity.estimated_weeks != null ? String(opportunity.estimated_weeks) : '',
  })
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)

  const set = (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }))

  const num = (v: string) => v === '' ? null : Number(v)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await opportunitiesApi.update(opportunity.id, {
        name: form.name,
        description: form.description || null,
        opportunity_type: (form.opportunity_type || null) as Opportunity['opportunity_type'],
        impact_score: num(form.impact_score),
        effort_score: num(form.effort_score),
        estimated_weeks: num(form.estimated_weeks),
      })
      onSave()
    } catch {
      toast('Error al guardar la oportunidad. Inténtalo de nuevo.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-[#1E293B]">Editar oportunidad</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-lg leading-none">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-5">

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
            <input required className={inputClass} value={form.name} onChange={set('name')} />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Descripción</label>
            <textarea className={inputClass} rows={2} value={form.description} onChange={set('description')} />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tipo</label>
            <select className={inputClass} value={form.opportunity_type} onChange={set('opportunity_type')}>
              <option value="">— Sin asignar —</option>
              <option value="quick_win">Quick Win</option>
              <option value="strategic">Estratégico</option>
              <option value="nice_to_have">Deseable</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Impacto (1–10)</label>
              <input
                type="number" min={1} max={10} placeholder="—"
                className={inputClass} value={form.impact_score} onChange={set('impact_score')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Esfuerzo (1–10)</label>
              <input
                type="number" min={1} max={10} placeholder="—"
                className={inputClass} value={form.effort_score} onChange={set('effort_score')}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Semanas estimadas</label>
            <input
              type="number" min={1} placeholder="—"
              className={inputClass} value={form.estimated_weeks} onChange={set('estimated_weeks')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={saving}>Guardar</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── CompanyDetail ────────────────────────────────────────────────────────────

export default function CompanyDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { applyBranding, resetBranding } = useBrandingStore()

  const [company, setCompany] = useState<Company | null>(null)
  const [diagnostic, setDiagnostic] = useState<Diagnostic | null>(null)
  const [processes, setProcesses] = useState<Process[]>([])
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])

  const [companyForm, setCompanyForm] = useState(COMPANY_BLANK)
  const [diagForm, setDiagForm] = useState(DIAG_BLANK)

  const [loading, setLoading] = useState(true)
  const [savingCompany, setSavingCompany] = useState(false)
  const [savingDiag, setSavingDiag] = useState(false)
  const [showProcessModal, setShowProcessModal] = useState(false)
  const [showImportWizard, setShowImportWizard] = useState(false)
  const [editingProcess, setEditingProcess] = useState<Process | null>(null)
  const [editingOpportunity, setEditingOpportunity] = useState<Opportunity | null>(null)
  const [activeSection, setActiveSection] = useState<string>('empresa')
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [expandedInterview, setExpandedInterview] = useState<string | null>(null)
  const [clientUsers, setClientUsers] = useState<User[]>([])
  const [showClientUserModal, setShowClientUserModal] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    title: string
    message: string
    onConfirm: () => void
    loading?: boolean
  }>({ open: false, title: '', message: '', onConfirm: () => {} })

  // ── Load ───────────────────────────────────────────────────────────────────

  const loadProcesses = (diagId: string) =>
    processesApi.list(diagId).then(({ data }) => setProcesses(data))

  const loadOpportunities = (diagId: string) =>
    opportunitiesApi.list(diagId).then(({ data }) => setOpportunities(data))

  const loadInterviews = (diagId: string) =>
    interviewsApi.list(diagId).then(({ data }) => setInterviews(data)).catch(() => {})

  const loadClientUsers = () => {
    if (id) usersApi.listByCompany(id).then(({ data }) => setClientUsers(data))
  }

  useEffect(() => {
    if (!id) return
    setLoading(true)
    setCompany(null)
    setDiagnostic(null)

    const loadCompany = companiesApi.get(id).then(({ data: co }) => {
      setCompany(co)
      setCompanyForm({
        name: co.name,
        sector: co.sector ?? '',
        employees_count: String(co.employees_count ?? ''),
        annual_revenue: String(co.annual_revenue ?? ''),
        location: co.location ?? '',
        website: co.website ?? '',
        contact_name: co.contact_name ?? '',
        contact_role: co.contact_role ?? '',
        contact_email: co.contact_email ?? '',
        contact_phone: co.contact_phone ?? '',
        notes: co.notes ?? '',
        logo_url: co.logo_url ?? '',
        primary_color: co.primary_color ?? '#1E3A5F',
        accent_color: co.accent_color ?? '#3B82F6',
      })
    })

    const loadDiag = diagnosticsApi.list()
      .then(({ data: diags }) => {
        const diag = diags
          .filter((d) => d.company_id === id)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null

        setDiagnostic(diag)
        if (diag) {
          setDiagForm({
            name: diag.name,
            status: diag.status,
            executive_summary: diag.executive_summary ?? '',
            opening_hook: diag.opening_hook ?? '',
            mandate_description: diag.mandate_description ?? '',
            start_date: diag.start_date ?? '',
            end_date: diag.end_date ?? '',
          })
          loadProcesses(diag.id)
          loadOpportunities(diag.id)
          loadInterviews(diag.id)
        }
      })
      .catch(() => { setDiagnostic(null); toast('No se pudo cargar el diagnóstico asociado.', 'error') })

    Promise.allSettled([loadCompany, loadDiag]).then(() => {
      setLoading(false)
      loadClientUsers()
    })
  }, [id])

  // ── Save company ───────────────────────────────────────────────────────────

  const safeNum = (v: string) => { const n = Number(v); return v.trim() === '' || isNaN(n) ? null : n }

  const doSaveCompany = async () => {
    if (!id) return
    setSavingCompany(true)
    try {
      const payload = {
        ...companyForm,
        employees_count: safeNum(companyForm.employees_count),
        annual_revenue: safeNum(companyForm.annual_revenue),
        sector: companyForm.sector || null,
        location: companyForm.location || null,
        website: companyForm.website || null,
        contact_name: companyForm.contact_name || null,
        contact_role: companyForm.contact_role || null,
        contact_email: companyForm.contact_email || null,
        contact_phone: companyForm.contact_phone || null,
        notes: companyForm.notes || null,
        logo_url: companyForm.logo_url || null,
        primary_color: companyForm.primary_color || null,
        accent_color: companyForm.accent_color || null,
      }
      const { data } = await companiesApi.update(id, payload)
      setCompany(data)
      applyBranding(data)
    } catch {
      toast('Error al guardar los datos de la empresa.', 'error')
    } finally {
      setSavingCompany(false)
    }
  }

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault()
    doSaveCompany()
  }

  // ── Save diagnostic ────────────────────────────────────────────────────────

  const doSaveDiag = async () => {
    if (!id) return
    setSavingDiag(true)
    try {
      const payload = {
        ...diagForm,
        company_id: id,
        executive_summary: diagForm.executive_summary || null,
        opening_hook: diagForm.opening_hook || null,
        mandate_description: diagForm.mandate_description || null,
        start_date: diagForm.start_date || null,
        end_date: diagForm.end_date || null,
      }
      if (diagnostic) {
        const { data } = await diagnosticsApi.update(diagnostic.id, payload)
        setDiagnostic(data)
      } else {
        const { data } = await diagnosticsApi.create(payload as Parameters<typeof diagnosticsApi.create>[0])
        setDiagnostic(data)
        setDiagForm({
          name: data.name,
          status: data.status,
          executive_summary: data.executive_summary ?? '',
          opening_hook: data.opening_hook ?? '',
          mandate_description: data.mandate_description ?? '',
          start_date: data.start_date ?? '',
          end_date: data.end_date ?? '',
        })
        loadProcesses(data.id)
      }
    } catch {
      toast(diagnostic ? 'Error al guardar el diagnóstico.' : 'Error al crear el diagnóstico.', 'error')
    } finally {
      setSavingDiag(false)
    }
  }

  const handleSaveDiag = (e: React.FormEvent) => {
    e.preventDefault()
    doSaveDiag()
  }

  // ── Delete company ─────────────────────────────────────────────────────────

  const handleDeleteCompany = () => {
    if (!id || !company) return
    setConfirmDialog({
      open: true,
      title: `Eliminar empresa`,
      message: `¿Eliminar "${company.name}" y todos sus datos? Esta acción no se puede deshacer.`,
      onConfirm: async () => {
        setConfirmDialog(d => ({ ...d, loading: true }))
        await companiesApi.delete(id)
        navigate('/admin/companies')
      },
    })
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  const setCo = (key: keyof typeof COMPANY_BLANK) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setCompanyForm((f) => ({ ...f, [key]: e.target.value }))

  const setDiag = (key: keyof typeof DIAG_BLANK) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setDiagForm((f) => ({ ...f, [key]: e.target.value }))

  // ── Scrollspy ──────────────────────────────────────────────────────────────

  const SECTION_IDS = ['empresa', 'procesos', 'oportunidades', 'entrevistas'] as const

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  useEffect(() => {
    if (loading) return
    const observer = new IntersectionObserver(
      (entries) => {
        const topEntry = entries
          .filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (topEntry) setActiveSection(topEntry.target.id)
      },
      { rootMargin: '-10% 0px -80% 0px', threshold: 0 }
    )
    SECTION_IDS.forEach(sid => { const el = document.getElementById(sid); if (el) observer.observe(el) })
    return () => observer.disconnect()
  }, [loading])

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────

  const anyModalOpen = confirmDialog.open || showImportWizard || !!editingOpportunity
    || !!editingProcess || showProcessModal || showClientUserModal

  const isInputActive = () => {
    const el = document.activeElement
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
  }

  useKeyboardShortcut({ key: 's', ctrlOrMeta: true }, () => {
    doSaveCompany()
    doSaveDiag()
  })

  useKeyboardShortcut({ key: 'Escape' }, () => {
    if (confirmDialog.open)   { setConfirmDialog(d => ({ ...d, open: false })); return }
    if (showImportWizard)     { setShowImportWizard(false); return }
    if (editingOpportunity)   { setEditingOpportunity(null); return }
    if (editingProcess)       { setEditingProcess(null); return }
    if (showProcessModal)     { setShowProcessModal(false); return }
    if (showClientUserModal)  { setShowClientUserModal(false); return }
  })

  useKeyboardShortcut(
    [
      { key: 'ArrowRight', enabled: !anyModalOpen },
      { key: 'ArrowLeft',  enabled: !anyModalOpen },
    ],
    (e) => {
      if (isInputActive()) return
      const idx = SECTION_IDS.indexOf(activeSection as typeof SECTION_IDS[number])
      if (e.key === 'ArrowRight' && idx < SECTION_IDS.length - 1) scrollToSection(SECTION_IDS[idx + 1])
      if (e.key === 'ArrowLeft'  && idx > 0)                       scrollToSection(SECTION_IDS[idx - 1])
    }
  )

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading || !company) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div>
      <Header
        title={company.name}
        actions={
          <div className="flex items-center gap-3">
            {diagnostic && (
              <button
                onClick={() => navigate(`/client/explorer?diagnostic=${diagnostic.id}`)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-light transition-colors"
              >
                <span>👁</span> Vista Cliente
              </button>
            )}
            <Button variant="ghost" onClick={() => navigate('/admin/companies')}>← Empresas</Button>
          </div>
        }
      />

      {/* Breadcrumb */}
      <div className="px-8 py-2.5 bg-white border-b border-slate-100">
        <nav className="flex items-center gap-1.5 text-xs text-slate-400">
          <Link to="/admin/companies" className="hover:text-slate-600 transition-colors">Empresas</Link>
          <span>›</span>
          <span className="text-slate-600 font-medium">{company.name}</span>
        </nav>
      </div>

      {/* Main layout: left sticky nav + scrollable sections */}
      <div className="flex">
        <aside className="w-44 shrink-0 border-r border-slate-100 bg-white">
          <nav className="sticky top-0 pt-6 px-3 pb-8 space-y-0.5">
            {([
              { id: 'empresa',       label: 'Empresa · Diagnóstico' },
              { id: 'procesos',      label: processes.length > 0 ? `Procesos (${processes.length})` : 'Procesos' },
              { id: 'oportunidades', label: opportunities.length > 0 ? `Oportunidades (${opportunities.length})` : 'Oportunidades' },
              { id: 'entrevistas',   label: interviews.length > 0 ? `Entrevistas (${interviews.length})` : 'Entrevistas' },
            ]).map(s => (
              <button
                key={s.id}
                onClick={() => scrollToSection(s.id)}
                className={`w-full text-left text-sm px-3 py-2 rounded-lg transition-colors ${
                  activeSection === s.id
                    ? 'bg-slate-100 text-[#1E3A5F] font-medium'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                {s.label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1 p-8 space-y-10 min-w-0">

          {/* ── Empresa + Diagnóstico (lado a lado) ──────────────────────── */}
          <section id="empresa">
            <div className="grid grid-cols-2 gap-6">

              {/* Columna izquierda: Empresa */}
              <form onSubmit={handleSaveCompany} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-5">
                <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-widest">Datos de la empresa</h2>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Nombre *</label>
                  <input className={inputClass} value={companyForm.name} onChange={setCo('name')} required />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Sector</label>
                    <input className={inputClass} value={companyForm.sector} onChange={setCo('sector')} placeholder="Construcción, Retail…" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Nº empleados</label>
                    <input className={inputClass} type="number" value={companyForm.employees_count} onChange={setCo('employees_count')} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Facturación anual (€)</label>
                    <input className={inputClass} type="number" value={companyForm.annual_revenue} onChange={setCo('annual_revenue')} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Localización</label>
                    <input className={inputClass} value={companyForm.location} onChange={setCo('location')} />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Contacto</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Nombre</label>
                      <input className={inputClass} value={companyForm.contact_name} onChange={setCo('contact_name')} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Cargo</label>
                      <input className={inputClass} value={companyForm.contact_role} onChange={setCo('contact_role')} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
                      <input className={inputClass} type="email" value={companyForm.contact_email} onChange={setCo('contact_email')} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Teléfono</label>
                      <input className={inputClass} value={companyForm.contact_phone} onChange={setCo('contact_phone')} />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Notas internas</label>
                  <textarea className={inputClass} rows={3} value={companyForm.notes} onChange={setCo('notes')} />
                </div>

                {/* Branding */}
                <div className="border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Branding del cliente</p>
                    <button
                      type="button"
                      onClick={() => {
                        setCompanyForm(f => ({ ...f, logo_url: '', primary_color: '#1E3A5F', accent_color: '#3B82F6' }))
                        resetBranding()
                      }}
                      className="text-xs text-slate-400 hover:text-slate-600 underline underline-offset-2 transition-colors"
                    >
                      Restaurar defaults
                    </button>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">URL del logo</label>
                      <input className={inputClass} type="url" value={companyForm.logo_url} onChange={setCo('logo_url')} placeholder="https://empresa.com/logo.png" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">Color primario</label>
                        <div className="flex items-center gap-2">
                          <input type="color" value={companyForm.primary_color} onChange={setCo('primary_color')} className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer p-0.5 flex-shrink-0" />
                          <input className={inputClass} value={companyForm.primary_color} onChange={setCo('primary_color')} placeholder="#1E3A5F" maxLength={7} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">Color de acento</label>
                        <div className="flex items-center gap-2">
                          <input type="color" value={companyForm.accent_color} onChange={setCo('accent_color')} className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer p-0.5 flex-shrink-0" />
                          <input className={inputClass} value={companyForm.accent_color} onChange={setCo('accent_color')} placeholder="#3B82F6" maxLength={7} />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                      <div className="w-7 h-7 rounded-md flex-shrink-0" style={{ background: companyForm.primary_color || '#1E3A5F' }} />
                      <div className="w-7 h-7 rounded-md flex-shrink-0" style={{ background: companyForm.accent_color || '#3B82F6' }} />
                      <span className="text-xs text-slate-400">Vista previa — se aplica al guardar</span>
                    </div>
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between pt-1 border-t border-slate-50">
                  <button type="button" onClick={handleDeleteCompany} className="text-xs text-red-400 hover:text-red-600 transition-colors">
                    Eliminar empresa
                  </button>
                  <Button type="submit" loading={savingCompany}>Guardar empresa</Button>
                </div>
              </form>

              {/* Columna derecha: Diagnóstico */}
              <div id="diagnostico">
                <form onSubmit={handleSaveDiag} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4 h-full">
                  <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-widest">
                    {diagnostic ? 'Diagnóstico' : 'Crear diagnóstico'}
                  </h2>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Nombre *</label>
                    <input className={inputClass} value={diagForm.name} onChange={setDiag('name')} required placeholder="Diagnóstico 2025…" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Estado</label>
                      <select className={inputClass} value={diagForm.status} onChange={setDiag('status')}>
                        {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Fecha inicio</label>
                      <input className={inputClass} type="date" value={diagForm.start_date} onChange={setDiag('start_date')} />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Resumen ejecutivo</label>
                    <textarea className={`${inputClass} resize-y`} rows={5} style={{ overflowWrap: 'break-word' }} value={diagForm.executive_summary} onChange={setDiag('executive_summary')} placeholder="Síntesis del diagnóstico operacional…" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Hook de apertura</label>
                    <textarea className={`${inputClass} resize-y`} rows={3} style={{ overflowWrap: 'break-word' }} value={diagForm.opening_hook} onChange={setDiag('opening_hook')} placeholder="Frase impactante para iniciar la presentación…" />
                  </div>

                  <div className="mt-auto flex justify-end pt-1 border-t border-slate-50">
                    <Button type="submit" loading={savingDiag}>
                      {diagnostic ? 'Guardar diagnóstico' : '+ Crear diagnóstico'}
                    </Button>
                  </div>
                </form>

              </div>

            </div>

            {/* Segunda fila: Slides + Acceso cliente lado a lado */}
            {diagnostic && (
              <div className="grid grid-cols-2 gap-6 mt-6">
                <PresentationStepsPanel diagnosticId={diagnostic.id} processes={processes} className="h-full" />

                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden h-full">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                    <div>
                      <h3 className="font-semibold text-[#1E293B] text-sm">Acceso cliente</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Usuarios que pueden ver el diagnóstico</p>
                    </div>
                    <Button size="sm" onClick={() => setShowClientUserModal(true)}>+ Crear acceso</Button>
                  </div>
                  {clientUsers.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-slate-400">Sin usuarios cliente aún.</p>
                  ) : (
                    <ul className="divide-y divide-slate-50">
                      {clientUsers.map((u) => (
                        <li key={u.id} className="px-5 py-3 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{u.email}</p>
                            {u.full_name && <p className="text-xs text-slate-400">{u.full_name}</p>}
                          </div>
                          <button
                            onClick={() => setConfirmDialog({
                              open: true,
                              title: 'Revocar acceso',
                              message: `¿Eliminar el acceso de ${u.email}? El usuario no podrá iniciar sesión.`,
                              onConfirm: async () => {
                                setConfirmDialog(d => ({ ...d, loading: true }))
                                await usersApi.delete(u.id)
                                loadClientUsers()
                                setConfirmDialog(d => ({ ...d, open: false }))
                              },
                            })}
                            className="text-xs text-red-400 hover:text-red-600 transition-colors"
                          >
                            Eliminar
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* ── Procesos ─────────────────────────────────────────────────── */}
          <section id="procesos">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">Procesos</h3>
              {diagnostic && (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setShowImportWizard(true)}>Importar con IA</Button>
                  <Button size="sm" onClick={() => setShowProcessModal(true)}>+ Nuevo</Button>
                </div>
              )}
            </div>
            {!diagnostic ? (
              <EmptyState icon={<EmptyDataIcon />} title="Sin diagnóstico" description="Guardá el diagnóstico primero para gestionar procesos." />
            ) : processes.length === 0 ? (
              <EmptyState
                icon={<EmptyDataIcon />}
                title="Sin procesos aún"
                description="Importá una transcripción o creá un proceso manualmente."
                action={<Button size="sm" variant="secondary" onClick={() => setShowProcessModal(true)}>Crear primer proceso</Button>}
              />
            ) : (
              <ul className="divide-y divide-slate-50">
                {processes.map((p) => (
                  <li key={p.id} className="px-5 py-3.5 hover:bg-slate-50 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          {p.is_priority && <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0 inline-block" />}
                          <p className="text-sm font-medium text-slate-800 break-words">{p.name}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {p.total_hours_week != null && (
                            <span className="text-xs text-slate-400">{Number(p.total_hours_week).toFixed(0)}h/sem</span>
                          )}
                          {p.total_annual_cost != null && (
                            <span className="text-xs text-red-400 font-medium">
                              {Number(p.total_annual_cost).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <Button size="sm" variant="ghost" onClick={() => setEditingProcess(p)} className="text-slate-500 hover:text-slate-800">Métricas</Button>
                        <Button size="sm" variant="ghost" onClick={() => navigate(`/admin/diagnostics/${diagnostic.id}/processes/${p.id}`)} className="text-[#3B82F6] hover:text-[#1E3A5F]">Editar mapa →</Button>
                        <Button
                          size="sm" variant="ghost"
                          onClick={() => setConfirmDialog({
                            open: true,
                            title: 'Eliminar proceso',
                            message: `¿Eliminar "${p.name}"? Se eliminarán también todos sus pasos y flujos de datos. Esta acción no se puede deshacer.`,
                            onConfirm: async () => {
                              setConfirmDialog(d => ({ ...d, loading: true }))
                              await processesApi.delete(p.id)
                              setProcesses(prev => prev.filter(x => x.id !== p.id))
                              setConfirmDialog(d => ({ ...d, open: false }))
                            },
                          })}
                          className="text-red-400 hover:text-red-600"
                        >
                          Eliminar
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          </section>

          {/* ── Oportunidades ────────────────────────────────────────────── */}
          <section id="oportunidades">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">Oportunidades</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {opportunities.length > 0
                  ? `${opportunities.length} identificadas — editá impacto y esfuerzo para activar la matriz`
                  : 'Las oportunidades se crean automáticamente al importar con IA'}
              </p>
            </div>
            {!diagnostic ? (
              <EmptyState icon={<EmptyDataIcon />} title="Sin diagnóstico" description="Guardá el diagnóstico primero para ver oportunidades." />
            ) : opportunities.length === 0 ? (
              <EmptyState
                icon={<EmptyDataIcon />}
                title="Sin oportunidades aún"
                description="Las oportunidades se generan al importar una transcripción con IA."
              />
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-4 py-2 text-left font-medium text-slate-500 w-[40%]">Nombre</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-500 w-[18%]">Tipo</th>
                    <th className="px-3 py-2 text-center font-medium text-slate-500 w-[12%]">Impacto</th>
                    <th className="px-3 py-2 text-center font-medium text-slate-500 w-[12%]">Esfuerzo</th>
                    <th className="px-3 py-2 w-[10%]" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {opportunities.map((opp) => (
                    <tr key={opp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-2.5 text-slate-800 font-medium">{opp.name}</td>
                      <td className="px-3 py-2.5">
                        {opp.opportunity_type ? (
                          <span className={`px-2 py-0.5 rounded font-medium ${
                            opp.opportunity_type === 'quick_win' ? 'bg-green-50 text-green-700' :
                            opp.opportunity_type === 'strategic' ? 'bg-blue-50 text-blue-700' :
                                                                   'bg-slate-100 text-slate-500'
                          }`}>
                            {opp.opportunity_type === 'quick_win' ? 'Quick Win' :
                             opp.opportunity_type === 'strategic' ? 'Estratégico' : 'Deseable'}
                          </span>
                        ) : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="number" min={1} max={10}
                          defaultValue={opp.impact_score ?? ''}
                          placeholder="—"
                          className="w-12 text-center px-1.5 py-1 border border-slate-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                          onBlur={async (e) => {
                            const val = e.target.value === '' ? null : Number(e.target.value)
                            if (val === opp.impact_score) return
                            await opportunitiesApi.update(opp.id, { impact_score: val })
                            setOpportunities(prev => prev.map(o => o.id === opp.id ? { ...o, impact_score: val } : o))
                          }}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="number" min={1} max={10}
                          defaultValue={opp.effort_score ?? ''}
                          placeholder="—"
                          className="w-12 text-center px-1.5 py-1 border border-slate-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                          onBlur={async (e) => {
                            const val = e.target.value === '' ? null : Number(e.target.value)
                            if (val === opp.effort_score) return
                            await opportunitiesApi.update(opp.id, { effort_score: val })
                            setOpportunities(prev => prev.map(o => o.id === opp.id ? { ...o, effort_score: val } : o))
                          }}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button type="button" onClick={() => setEditingOpportunity(opp)} className="text-slate-400 hover:text-slate-700 transition-colors font-medium">
                          Editar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          </section>

          {/* ── Entrevistas ──────────────────────────────────────────────── */}
          <section id="entrevistas">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-[#1E293B] text-sm">Entrevistas</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {!diagnostic
                  ? 'Las entrevistas se importan al crear un diagnóstico con IA'
                  : interviews.length > 0
                    ? `${interviews.length} ${interviews.length === 1 ? 'entrevistado importado' : 'entrevistados importados'}`
                    : 'Las entrevistas se importan automáticamente al usar el wizard de IA'}
              </p>
            </div>
            {!diagnostic ? (
              <EmptyState icon={<EmptyDataIcon />} title="Sin diagnóstico" description="Guardá el diagnóstico primero para ver entrevistas." />
            ) : interviews.length === 0 ? (
              <EmptyState
                icon={<EmptyDataIcon />}
                title="Sin entrevistas importadas"
                description="Las entrevistas se importan automáticamente al usar el wizard de IA."
              />
            ) : (
              <div className="divide-y divide-slate-50">
                {interviews.map(iv => {
                  const credColor = iv.data_credibility === 'high' ? 'bg-emerald-100 text-emerald-700' : iv.data_credibility === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
                  const credLabel = iv.data_credibility === 'high' ? 'Alta' : iv.data_credibility === 'medium' ? 'Media' : iv.data_credibility === 'low' ? 'Baja' : '—'
                  const isExpanded = expandedInterview === iv.id
                  return (
                    <div key={iv.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedInterview(isExpanded ? null : iv.id)}
                        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors text-left gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-500 shrink-0">
                            {(iv.interviewee_name?.[0] ?? '?').toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800 break-words">{iv.interviewee_name ?? 'Sin nombre'}</p>
                            <p className="text-xs text-slate-400 break-words">{iv.interviewee_role ?? iv.interviewee_department ?? 'Sin rol'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs font-medium rounded-full px-2.5 py-0.5 ${credColor}`}>{credLabel}</span>
                          <span className="text-xs text-slate-400">{(iv.pain_points ?? []).length} pain points</span>
                          <span className="text-xs text-slate-300">·</span>
                          <span className="text-xs text-slate-400">{(iv.key_quotes ?? []).length} citas</span>
                          <span className="text-slate-300 text-xs ml-1">{isExpanded ? '▲' : '▼'}</span>
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="px-5 pb-5 space-y-4 bg-slate-50/50">
                          {(iv.pain_points ?? []).length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Pain points</p>
                              <ul className="space-y-2">
                                {(iv.pain_points ?? []).map((pp, idx) => (
                                  <li key={idx} className="flex items-start gap-3 text-xs">
                                    <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                                    <span className="flex-1 text-slate-700">{pp.description}</span>
                                    <span className="text-slate-400 shrink-0">{pp.impact_hours_week}h/sem · {pp.impact_euros_month}€/mes</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {(iv.key_quotes ?? []).length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Citas clave</p>
                              <ul className="space-y-1.5">
                                {(iv.key_quotes ?? []).map((q, idx) => (
                                  <li key={idx} className="text-xs text-slate-600 italic border-l-2 border-slate-200 pl-3">"{q}"</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {iv.workflow_observations && (
                            <div>
                              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Observaciones</p>
                              <p className="text-xs text-slate-600">{iv.workflow_observations}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          </section>

        </div>
      </div>

      {/* Modal nuevo proceso */}
      {showProcessModal && diagnostic && (
        <ProcessModal
          diagnosticId={diagnostic.id}
          onSave={() => { setShowProcessModal(false); loadProcesses(diagnostic.id) }}
          onClose={() => setShowProcessModal(false)}
        />
      )}

      {editingProcess && diagnostic && (
        <ProcessMetricsModal
          process={editingProcess}
          onSave={() => { setEditingProcess(null); loadProcesses(diagnostic.id) }}
          onClose={() => setEditingProcess(null)}
        />
      )}

      {editingOpportunity && diagnostic && (
        <OpportunityEditModal
          opportunity={editingOpportunity}
          onSave={() => { setEditingOpportunity(null); loadOpportunities(diagnostic.id) }}
          onClose={() => setEditingOpportunity(null)}
        />
      )}

      {/* Smart Import Wizard */}
      {showImportWizard && diagnostic && (
        <SmartImportWizard
          diagnosticId={diagnostic.id}
          onClose={() => setShowImportWizard(false)}
          onImportComplete={() => loadProcesses(diagnostic.id)}
        />
      )}

      {/* Modal acceso cliente */}
      {showClientUserModal && id && (
        <ClientUserModal
          companyId={id}
          onSave={() => { setShowClientUserModal(false); loadClientUsers() }}
          onClose={() => setShowClientUserModal(false)}
        />
      )}

      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        loading={confirmDialog.loading}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(d => ({ ...d, open: false, loading: false }))}
      />
    </div>
  )
}
