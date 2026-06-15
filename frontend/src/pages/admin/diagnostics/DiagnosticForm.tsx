import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { diagnosticsApi, companiesApi, processesApi } from '@/api/apiClient'
import type { Company, Process, PresentationStep } from '@/types'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { SmartImportWizard } from './SmartImportWizard'
import { useToast } from '@/components/ui/ToastContext'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'

// ─── Modal rápido para crear proceso ─────────────────────────────────────────

interface ProcessModalProps {
  diagnosticId: string
  onSave: () => void
  onClose: () => void
}

function ProcessModal({ diagnosticId, onSave, onClose }: ProcessModalProps) {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await processesApi.create(diagnosticId, { name })
      onSave()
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
        <h3 className="font-bold text-[#1E293B] mb-4">Nuevo proceso</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre del proceso *</label>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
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

// ─── Presentation Steps Configurator ─────────────────────────────────────────

const STEP_DEFS: Record<string, { label: string; icon: string }> = {
  hook:        { label: 'Hook de apertura',    icon: '' },
  mandate:     { label: 'El mandato',          icon: '' },
  ops_canvas:  { label: 'Ops Canvas',          icon: '' },
  process:     { label: 'Mapa de proceso',     icon: '' },
  heatmap:     { label: 'Análisis de personas', icon: '' },
  leakages:    { label: 'Fugas de ingreso',    icon: '' },
  errors:      { label: 'Cascada de errores',  icon: '' },
  simulator:   { label: 'Simulador ROI',       icon: '' },
  money_slide: { label: 'Money Slide',         icon: '' },
  close:       { label: 'Cierre',              icon: '' },
}

interface PresentationStepsPanelProps {
  diagnosticId: string
  processes: Process[]
}

function PresentationStepsPanel({ diagnosticId, processes }: PresentationStepsPanelProps) {
  const [steps, setSteps] = useState<PresentationStep[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [openNote, setOpenNote] = useState<string | null>(null)
  const [showAddMenu, setShowAddMenu] = useState(false)

  useEffect(() => {
    diagnosticsApi.getPresentation(diagnosticId).then(({ data }) => {
      setSteps((data.presentation_steps ?? []) as PresentationStep[])
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [diagnosticId])

  const save = async () => {
    setSaving(true)
    try {
      await diagnosticsApi.updatePresentation(diagnosticId, steps)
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

  const remove = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 })))
  }

  const addStep = (type: string) => {
    const def = STEP_DEFS[type]
    const newStep: PresentationStep = {
      id: `${Date.now()}`,
      type: type as PresentationStep['type'],
      title: def.label,
      order: steps.length + 1,
    }
    setSteps((prev) => [...prev, newStep])
    setShowAddMenu(false)
  }

  const updateNote = (idx: number, note: string) => {
    setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, consultant_note: note } : s))
  }

  const updateProcessId = (idx: number, processId: string) => {
    setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, process_id: processId } : s))
  }

  if (loading) return null

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div>
          <h3 className="font-semibold text-slate-800 text-sm">Slides de presentación</h3>
          <p className="text-xs text-slate-400 mt-0.5">Configura el orden y notas de consultor para la presentación al cliente</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Button size="sm" variant="secondary" onClick={() => setShowAddMenu((v) => !v)}>
              + Añadir slide
            </Button>
            {showAddMenu && (
              <div className="absolute right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl z-20 min-w-[200px] py-1">
                {Object.entries(STEP_DEFS).map(([type, def]) => (
                  <button
                    key={type}
                    onClick={() => addStep(type)}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-slate-50 flex items-center gap-2"
                  >
                    <span>{def.icon}</span>
                    <span>{def.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button size="sm" loading={saving} onClick={save}>
            Guardar
          </Button>
        </div>
      </div>

      {steps.length === 0 ? (
        <div className="p-8 text-center text-slate-400 text-sm">
          <p className="mb-1">No hay slides configurados.</p>
          <p className="text-xs">Usa el botón "Añadir slide" para construir la presentación.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-50">
          {steps.map((step, idx) => {
            const def = STEP_DEFS[step.type] ?? { label: step.type, icon: '' }
            const isNoteOpen = openNote === step.id
            return (
              <li key={step.id} className="px-5 py-3 hover:bg-slate-50/50">
                <div className="flex items-start gap-3">
                  {/* Order + arrows */}
                  <div className="flex flex-col items-center gap-0.5 pt-0.5">
                    <span className="text-[10px] text-slate-300 font-mono w-5 text-center">{idx + 1}</span>
                    <button
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      className="text-slate-300 hover:text-slate-600 disabled:opacity-20 text-xs leading-none"
                    >▲</button>
                    <button
                      onClick={() => move(idx, 1)}
                      disabled={idx === steps.length - 1}
                      className="text-slate-300 hover:text-slate-600 disabled:opacity-20 text-xs leading-none"
                    >▼</button>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base">{def.icon}</span>
                      <span className="text-sm font-medium text-slate-800">{def.label}</span>
                      <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full font-mono">{step.type}</span>
                    </div>

                    {/* Process selector (only for 'process' type) */}
                    {step.type === 'process' && (
                      <select
                        value={step.process_id ?? ''}
                        onChange={(e) => updateProcessId(idx, e.target.value)}
                        className="w-full text-xs px-2 py-1 border border-slate-200 rounded-lg mb-1 focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
                      >
                        <option value="">Seleccionar proceso…</option>
                        {processes.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    )}

                    {/* Consultant note toggle */}
                    <button
                      onClick={() => setOpenNote(isNoteOpen ? null : step.id)}
                      className="text-[10px] text-[#3B82F6] hover:underline"
                    >
                      {isNoteOpen ? '▲ Ocultar nota' : '▼ Nota consultor'}
                      {step.consultant_note ? ' ✓' : ''}
                    </button>

                    {isNoteOpen && (
                      <textarea
                        rows={2}
                        value={step.consultant_note ?? ''}
                        onChange={(e) => updateNote(idx, e.target.value)}
                        placeholder="Nota visible solo para el consultor durante la presentación…"
                        className="mt-1 w-full text-xs px-2 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#3B82F6] resize-none"
                      />
                    )}
                  </div>

                  {/* Remove */}
                  <button
                    onClick={() => remove(idx)}
                    className="text-slate-300 hover:text-red-400 transition-colors text-sm mt-1 shrink-0"
                    title="Eliminar slide"
                  >
                    ✕
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ─── DiagnosticForm ───────────────────────────────────────────────────────────

export default function DiagnosticForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const isEdit = !!id

  const [companies, setCompanies] = useState<Company[]>([])
  const [processes, setProcesses] = useState<Process[]>([])
  const [loading, setLoading] = useState(false)
  const [showProcessModal, setShowProcessModal] = useState(false)
  const [showImportWizard, setShowImportWizard] = useState(false)
  const [form, setForm] = useState({
    company_id: '',
    name: '',
    status: 'draft',
    executive_summary: '',
    opening_hook: '',
    mandate_description: '',
    start_date: '',
    end_date: '',
  })

  const loadProcesses = () => {
    if (id) processesApi.list(id)
      .then(({ data }) => setProcesses(data))
      .catch(() => toast('Error al cargar los procesos del diagnóstico.', 'error'))
  }

  useEffect(() => {
    companiesApi.list()
      .then(({ data }) => setCompanies(data))
      .catch(() => toast('Error al cargar la lista de empresas.', 'error'))
    if (isEdit) {
      diagnosticsApi.get(id!)
        .then(({ data }) => {
          setForm({
            company_id: data.company_id,
            name: data.name,
            status: data.status,
            executive_summary: data.executive_summary ?? '',
            opening_hook: data.opening_hook ?? '',
            mandate_description: data.mandate_description ?? '',
            start_date: data.start_date ?? '',
            end_date: data.end_date ?? '',
          })
        })
        .catch(() => toast('Error al cargar los datos del diagnóstico.', 'error'))
      loadProcesses()
    }
  }, [id, isEdit])

  const doSave = async () => {
    setLoading(true)
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      toast('La fecha de fin no puede ser anterior a la fecha de inicio.', 'error')
      setLoading(false)
      return
    }
    try {
      const payload = {
        ...form,
        status: form.status as 'draft' | 'in_progress' | 'completed' | 'presented',
        executive_summary: form.executive_summary || null,
        opening_hook: form.opening_hook || null,
        mandate_description: form.mandate_description || null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      }
      if (isEdit) {
        await diagnosticsApi.update(id!, payload)
      } else {
        const { data } = await diagnosticsApi.create(payload as Parameters<typeof diagnosticsApi.create>[0])
        navigate(`/admin/diagnostics/${data.id}`)
        return
      }
      navigate('/admin/diagnostics')
    } catch {
      toast(
        isEdit ? 'Error al guardar los cambios del diagnóstico.' : 'Error al crear el diagnóstico.',
        'error'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    doSave()
  }

  useKeyboardShortcut({ key: 's', ctrlOrMeta: true }, doSave)
  useKeyboardShortcut({ key: 'Escape' }, () => {
    if (showImportWizard) { setShowImportWizard(false); return }
    if (showProcessModal) { setShowProcessModal(false); return }
    navigate('/admin/diagnostics')
  })

  const field = (label: string, key: keyof typeof form, type = 'text', options?: { value: string; label: string }[]) => (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      {options ? (
        <select
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
        >
          <option value="">Seleccionar...</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          rows={3}
          className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
        />
      ) : (
        <input
          type={type}
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
        />
      )}
    </div>
  )

  return (
    <div>
      <Header
        title={isEdit ? 'Editar diagnóstico' : 'Nuevo diagnóstico'}
        actions={
          <Button variant="ghost" onClick={() => navigate('/admin/diagnostics')}>
            ← Volver
          </Button>
        }
      />

      <div className="px-8 py-2.5 bg-white border-b border-slate-100">
        <nav className="flex items-center gap-1.5 text-xs text-slate-400">
          <Link to="/admin/diagnostics" className="hover:text-slate-600 transition-colors">Diagnósticos</Link>
          <span>›</span>
          <span className="text-slate-600 font-medium">{form.name || (isEdit ? '—' : 'Nuevo diagnóstico')}</span>
        </nav>
      </div>

      <div className="p-8 grid grid-cols-1 xl:grid-cols-3 gap-6 max-w-6xl">
        {/* Formulario principal */}
        <div className="xl:col-span-2">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-5">
            {field('Empresa', 'company_id', 'text',
              companies.map((c) => ({ value: c.id, label: c.name }))
            )}
            {field('Nombre del diagnóstico', 'name')}
            {field('Estado', 'status', 'text', [
              { value: 'draft', label: 'Borrador' },
              { value: 'in_progress', label: 'En progreso' },
              { value: 'completed', label: 'Completado' },
              { value: 'presented', label: 'Presentado' },
            ])}
            {field('Resumen ejecutivo', 'executive_summary', 'textarea')}
            {field('Hook de apertura (dato impactante)', 'opening_hook', 'textarea')}
            {field('Descripción del mandato', 'mandate_description', 'textarea')}
            <div className="grid grid-cols-2 gap-4">
              {field('Fecha inicio', 'start_date', 'date')}
              {field('Fecha fin', 'end_date', 'date')}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => navigate('/admin/diagnostics')}>
                Cancelar
              </Button>
              <Button type="submit" loading={loading}>
                {isEdit ? 'Guardar cambios' : 'Crear diagnóstico'}
              </Button>
            </div>
          </form>
        </div>

        {/* Panel de procesos (solo en modo edición) */}
        {isEdit && (
          <div className="xl:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h3 className="font-semibold text-slate-800 text-sm">Procesos</h3>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setShowImportWizard(true)}>
                    Importar con IA
                  </Button>
                  <Button size="sm" onClick={() => setShowProcessModal(true)}>
                    + Nuevo
                  </Button>
                </div>
              </div>

              {processes.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-400">
                  <p className="mb-3">No hay procesos aún.</p>
                  <Button size="sm" variant="secondary" onClick={() => setShowProcessModal(true)}>
                    Crear primer proceso
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-50">
                  {processes.map((p) => (
                    <li key={p.id} className="px-5 py-3.5 hover:bg-slate-50 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            {p.is_priority && <span className="text-xs">⭐</span>}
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
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/admin/diagnostics/${id}/processes/${p.id}`)}
                          className="shrink-0 text-[#3B82F6] hover:text-[#1E3A5F]"
                        >
                          Editar mapa →
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Acceso rápido al explorador cliente */}
            <div className="mt-4 bg-gradient-to-br from-[#1E3A5F] to-[#3B82F6] rounded-2xl p-4 text-white">
              <p className="text-xs font-semibold opacity-80 uppercase tracking-wide mb-1">Vista cliente</p>
              <p className="text-sm opacity-90 mb-3">Previsualiza cómo ve el cliente este diagnóstico.</p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/client/explorer')}
                className="w-full"
              >
                Abrir Explorer
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Presentation Steps Configurator */}
      {isEdit && id && (
        <div className="px-8 pb-8 max-w-6xl">
          <PresentationStepsPanel diagnosticId={id} processes={processes} />
        </div>
      )}

      {/* Modal nuevo proceso */}
      {showProcessModal && id && (
        <ProcessModal
          diagnosticId={id}
          onSave={() => {
            setShowProcessModal(false)
            loadProcesses()
          }}
          onClose={() => setShowProcessModal(false)}
        />
      )}

      {/* Smart Import Wizard */}
      {showImportWizard && id && (
        <SmartImportWizard
          diagnosticId={id}
          onClose={() => setShowImportWizard(false)}
          onImportComplete={() => {
            loadProcesses()
          }}
        />
      )}
    </div>
  )
}
