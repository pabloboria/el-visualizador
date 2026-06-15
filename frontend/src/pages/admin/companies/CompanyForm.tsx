import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { companiesApi, diagnosticsApi } from '@/api/apiClient'
import type { Diagnostic } from '@/types'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/ToastContext'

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
}

const STATUS_OPTIONS = [
  { value: 'draft',       label: 'Borrador' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'completed',   label: 'Completado' },
  { value: 'presented',   label: 'Presentado' },
]

export default function CompanyForm() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [company, setCompany] = useState(COMPANY_BLANK)
  const [diag, setDiag] = useState(DIAG_BLANK)
  const [loading, setLoading] = useState(false)

  const setCo = (key: keyof typeof COMPANY_BLANK) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setCompany((f) => ({ ...f, [key]: e.target.value }))

  const setDiagField = (key: keyof typeof DIAG_BLANK) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setDiag((f) => ({ ...f, [key]: e.target.value }))

  const safeNum = (v: string) => { const n = Number(v); return v.trim() === '' || isNaN(n) ? null : n }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    if (company.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(company.contact_email)) {
      toast('El formato del email de contacto no es válido.', 'error')
      setLoading(false)
      return
    }
    try {
      const { data: co } = await companiesApi.create({
        ...company,
        employees_count: safeNum(company.employees_count),
        annual_revenue: safeNum(company.annual_revenue),
        sector: company.sector || null,
        location: company.location || null,
        website: company.website || null,
        contact_name: company.contact_name || null,
        contact_role: company.contact_role || null,
        contact_email: company.contact_email || null,
        contact_phone: company.contact_phone || null,
        notes: company.notes || null,
        logo_url: company.logo_url || null,
        primary_color: company.primary_color || null,
        accent_color: company.accent_color || null,
      })
      if (diag.name.trim()) {
        await diagnosticsApi.create({
          ...diag,
          company_id: co.id,
          executive_summary: diag.executive_summary || null,
          opening_hook: diag.opening_hook || null,
          mandate_description: diag.mandate_description || null,
        })
      }
      navigate(`/admin/companies/${co.id}`)
    } catch {
      toast('Error al crear la empresa. Revisa los datos e inténtalo de nuevo.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <Header
        title="Nueva empresa"
        actions={<Button variant="ghost" onClick={() => navigate('/admin/companies')}>← Volver</Button>}
      />

      <form onSubmit={handleSubmit}>
        <div className="p-8 grid grid-cols-2 gap-6">

          {/* ── Columna izquierda: datos de empresa ─────────────────────────── */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-widest">Datos de la empresa</h2>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Nombre *</label>
                <input className={inputClass} value={company.name} onChange={setCo('name')} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Sector</label>
                <input className={inputClass} value={company.sector} onChange={setCo('sector')} placeholder="Construcción, Retail…" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Nº empleados</label>
                <input className={inputClass} type="number" value={company.employees_count} onChange={setCo('employees_count')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Facturación anual (€)</label>
                <input className={inputClass} type="number" value={company.annual_revenue} onChange={setCo('annual_revenue')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Localización</label>
                <input className={inputClass} value={company.location} onChange={setCo('location')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Nombre contacto</label>
                <input className={inputClass} value={company.contact_name} onChange={setCo('contact_name')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Cargo</label>
                <input className={inputClass} value={company.contact_role} onChange={setCo('contact_role')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Email contacto</label>
                <input className={inputClass} type="email" value={company.contact_email} onChange={setCo('contact_email')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Teléfono</label>
                <input className={inputClass} value={company.contact_phone} onChange={setCo('contact_phone')} />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Notas internas</label>
                <textarea className={inputClass} rows={3} value={company.notes} onChange={setCo('notes')} />
              </div>
            </div>

            {/* Branding */}
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Branding del cliente</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">URL del logo</label>
                  <input className={inputClass} type="url" value={company.logo_url} onChange={setCo('logo_url')} placeholder="https://empresa.com/logo.png" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Color primario</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={company.primary_color} onChange={setCo('primary_color')} className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer p-0.5" />
                    <input className={inputClass} value={company.primary_color} onChange={setCo('primary_color')} placeholder="#1E3A5F" maxLength={7} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Color de acento</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={company.accent_color} onChange={setCo('accent_color')} className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer p-0.5" />
                    <input className={inputClass} value={company.accent_color} onChange={setCo('accent_color')} placeholder="#3B82F6" maxLength={7} />
                  </div>
                </div>
                {/* Vista previa */}
                <div className="col-span-2 flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="w-8 h-8 rounded-lg flex-shrink-0" style={{ background: company.primary_color || '#1E3A5F' }} />
                  <div className="w-8 h-8 rounded-lg flex-shrink-0" style={{ background: company.accent_color || '#3B82F6' }} />
                  <span className="text-xs text-slate-400">Vista previa de colores</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Columna derecha: diagnóstico inicial ─────────────────────────── */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-widest">Diagnóstico inicial</h2>
              <p className="text-xs text-slate-400 mt-1">Opcional — puedes crearlo ahora o más tarde desde el detalle de la empresa.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Nombre del diagnóstico</label>
              <input className={inputClass} value={diag.name} onChange={setDiagField('name')} placeholder="Diagnóstico 2025…" />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Estado</label>
              <select className={inputClass} value={diag.status} onChange={setDiagField('status')}>
                {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Resumen ejecutivo</label>
              <textarea className={`${inputClass} resize-y`} rows={4} value={diag.executive_summary} onChange={setDiagField('executive_summary')} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Hook de apertura</label>
              <textarea className={`${inputClass} resize-y`} rows={3} value={diag.opening_hook} onChange={setDiagField('opening_hook')} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Descripción del mandato</label>
              <textarea className={`${inputClass} resize-y`} rows={3} value={diag.mandate_description} onChange={setDiagField('mandate_description')} />
            </div>
          </div>
        </div>

        {/* ── Barra de acciones ─────────────────────────────────────────────── */}
        <div className="px-8 pb-8 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => navigate('/admin/companies')}>Cancelar</Button>
          <Button type="submit" loading={loading}>
            Crear empresa{diag.name.trim() ? ' y diagnóstico' : ''}
          </Button>
        </div>
      </form>
    </div>
  )
}
