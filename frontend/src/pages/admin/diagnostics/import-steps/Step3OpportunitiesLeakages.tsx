import { useState } from 'react'
import type { AIExtractedOpportunity, AIExtractedLeakage, AIExtractedInterview } from '@/types'
import { ConfidenceBadge } from '../import-shared/ConfidenceBadge'
import { InterviewQuestionGuide } from '@/components/ui/InterviewQuestionGuide'
import type { InterviewType } from '@/data/interviewQuestions'

const OPP_TYPE_LABELS: Record<string, string> = {
  quick_win: 'Ganancia rápida', strategic: 'Estratégico', nice_to_have: 'Deseable',
}
const LEAK_CAT_LABELS: Record<string, string> = {
  unbilled_hours: 'Horas no facturadas', lost_leads: 'Leads perdidos',
  lost_renewals: 'Renovaciones perdidas', uncollected: 'No cobrado',
  unbilled_services: 'Servicios no facturados', uncontrolled_discounts: 'Descuentos no controlados',
}
const INTERVIEW_TYPE_LABELS: Record<string, string> = {
  executive: 'Ejecutivo', operative: 'Operativo', validation: 'Validación',
}
const CREDIBILITY_LABELS: Record<string, string> = {
  high: 'Alta', medium: 'Media', low: 'Baja',
}
const CREDIBILITY_COLORS: Record<string, string> = {
  high: 'bg-green-50 text-green-700', medium: 'bg-yellow-50 text-yellow-700', low: 'bg-red-50 text-red-700',
}

interface Props {
  opportunities: AIExtractedOpportunity[]
  leakages: AIExtractedLeakage[]
  interviews: AIExtractedInterview[]
  onChangeOpportunities: (v: AIExtractedOpportunity[]) => void
  onChangeLeakages: (v: AIExtractedLeakage[]) => void
  onChangeInterviews: (v: AIExtractedInterview[]) => void
}

function OppCard({ opp, onDelete, onChange }: { opp: AIExtractedOpportunity; onDelete: () => void; onChange: (o: AIExtractedOpportunity) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(opp)
  const set = (key: keyof AIExtractedOpportunity) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const val = e.target.type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value
    setDraft((d) => ({ ...d, [key]: val || null }))
  }
  if (editing) return (
    <div className="border-2 border-[#3B82F6] rounded-xl p-4 bg-blue-50/30">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="text-xs text-slate-500 block mb-0.5">Nombre *</label>
          <input className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.name} onChange={(e) => setDraft(d => ({...d, name: e.target.value}))} />
        </div>
        <div className="col-span-2">
          <label className="text-xs text-slate-500 block mb-0.5">Descripción</label>
          <textarea className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6] resize-none h-16" value={draft.description ?? ''} onChange={set('description')} />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Tipo</label>
          <select className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.opportunity_type ?? ''} onChange={set('opportunity_type')}>
            <option value="">— Sin tipo —</option>
            <option value="quick_win">Ganancia rápida</option>
            <option value="strategic">Estratégico</option>
            <option value="nice_to_have">Deseable</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Semanas estimadas</label>
          <input type="number" min={1} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.estimated_weeks ?? ''} onChange={set('estimated_weeks')} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-slate-500 block mb-0.5">Impacto (1-10)</label>
            <input type="number" min={1} max={10} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.impact_score ?? ''} onChange={set('impact_score')} />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-0.5">Esfuerzo (1-10)</label>
            <input type="number" min={1} max={10} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.effort_score ?? ''} onChange={set('effort_score')} />
          </div>
        </div>
        {draft.process_name && (
          <div className="col-span-2">
            <label className="text-xs text-slate-500 block mb-0.5">Proceso relacionado</label>
            <input className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.process_name} onChange={(e) => setDraft(d => ({...d, process_name: e.target.value}))} />
          </div>
        )}
        <div className="col-span-2 border-t border-slate-100 pt-2 mt-1">
          <p className="text-xs font-semibold text-slate-500 mb-2">Datos financieros (ROI)</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">Inversión (€)</label>
              <input type="number" min={0} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.investment_amount ?? ''} onChange={set('investment_amount')} />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">Ahorro anual en coste (€)</label>
              <input type="number" min={0} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.annual_cost_saving ?? ''} onChange={set('annual_cost_saving')} />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">Incremento ingresos anual (€)</label>
              <input type="number" min={0} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.annual_revenue_uplift ?? ''} onChange={set('annual_revenue_uplift')} />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">Fugas recuperadas anual (€)</label>
              <input type="number" min={0} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.annual_leakage_recovered ?? ''} onChange={set('annual_leakage_recovered')} />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">Coste operativo mensual (€)</label>
              <input type="number" min={0} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.monthly_operational_cost ?? ''} onChange={set('monthly_operational_cost')} />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">Payback (meses)</label>
              <input type="number" min={0} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.payback_months ?? ''} onChange={set('payback_months')} />
            </div>
          </div>
        </div>
      </div>
      <div className="flex gap-2 justify-end mt-2">
        <button onClick={() => { setDraft(opp); setEditing(false) }} className="px-3 py-1.5 text-xs text-slate-600">Cancelar</button>
        <button onClick={() => { onChange(draft); setEditing(false) }} className="px-3 py-1.5 bg-[#3B82F6] text-white text-xs rounded-lg">Guardar</button>
      </div>
    </div>
  )
  return (
    <div className="border border-slate-200 rounded-xl p-3 hover:border-slate-300 cursor-pointer group" onClick={() => setEditing(true)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-slate-800 text-sm break-words">{opp.name}</span>
            <ConfidenceBadge level={opp.confidence} />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {opp.opportunity_type && <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded">{OPP_TYPE_LABELS[opp.opportunity_type]}</span>}
            {opp.impact_score != null && <span className="bg-green-50 text-green-700 px-2 py-0.5 rounded">Impacto {opp.impact_score}/10</span>}
            {opp.effort_score != null && <span className="bg-orange-50 text-orange-700 px-2 py-0.5 rounded">Esfuerzo {opp.effort_score}/10</span>}
            {opp.estimated_weeks != null && <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded">{opp.estimated_weeks} sem.</span>}
            {opp.process_name && <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded break-words max-w-[140px]">↳ {opp.process_name}</span>}
            {opp.investment_amount != null && <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded">Inv. {opp.investment_amount.toLocaleString('es-ES')}€</span>}
            {(opp.annual_cost_saving != null || opp.annual_revenue_uplift != null) && (
              <span className="bg-green-50 text-green-700 px-2 py-0.5 rounded">
                Ahorro {((opp.annual_cost_saving ?? 0) + (opp.annual_revenue_uplift ?? 0)).toLocaleString('es-ES')}€/año
              </span>
            )}
            {opp.investment_amount == null && opp.annual_cost_saving == null && opp.annual_revenue_uplift == null && (
              <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-medium" title="Sin datos financieros → el Simulador no podrá calcular ROI. Haz clic para añadir.">Sin ROI — haz clic para completar</span>
            )}
          </div>
          {opp.evidence_quotes && opp.evidence_quotes.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
              {opp.evidence_quotes.map((q, qi) => (
                <p key={qi} className="text-xs text-slate-500 italic pl-2 border-l-2 border-blue-200">
                  &ldquo;{q}&rdquo;
                </p>
              ))}
            </div>
          )}
        </div>
        <button onClick={(e) => { e.stopPropagation(); onDelete() }} className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded text-xs">✕</button>
      </div>
    </div>
  )
}

function LeakageCard({ leak, onDelete, onChange }: { leak: AIExtractedLeakage; onDelete: () => void; onChange: (l: AIExtractedLeakage) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(leak)
  const set = (key: keyof AIExtractedLeakage) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const val = e.target.type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value
    setDraft((d) => ({ ...d, [key]: val || null }))
  }
  if (editing) return (
    <div className="border-2 border-[#3B82F6] rounded-xl p-4 bg-blue-50/30">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="text-xs text-slate-500 block mb-0.5">Nombre *</label>
          <input className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.name} onChange={(e) => setDraft(d => ({...d, name: e.target.value}))} />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Categoría</label>
          <select className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.category ?? ''} onChange={set('category')}>
            <option value="">— Sin categoría —</option>
            <option value="unbilled_hours">Horas no facturadas</option>
            <option value="lost_leads">Leads perdidos</option>
            <option value="lost_renewals">Renovaciones perdidas</option>
            <option value="uncollected">No cobrado</option>
            <option value="unbilled_services">Servicios no facturados</option>
            <option value="uncontrolled_discounts">Descuentos no controlados</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Importe mensual (€)</label>
          <input type="number" className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.monthly_amount ?? ''} onChange={set('monthly_amount')} />
        </div>
        <div className="col-span-2">
          <label className="text-xs text-slate-500 block mb-0.5">Evidencia</label>
          <textarea className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6] resize-none h-16" value={draft.evidence ?? ''} onChange={set('evidence')} />
        </div>
        <div className="col-span-2 flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 rounded border-slate-300 text-[#3B82F6] focus:ring-[#3B82F6]"
              checked={draft.is_recoverable}
              onChange={(e) => setDraft(d => ({ ...d, is_recoverable: e.target.checked }))}
            />
            <span className="text-xs text-slate-700">Es recuperable</span>
          </label>
          {draft.is_recoverable && (
            <div className="flex items-center gap-2 flex-1">
              <label className="text-xs text-slate-500 whitespace-nowrap">% recuperable</label>
              <input
                type="number" min={0} max={100}
                className="w-20 px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                value={draft.recovery_percentage ?? ''}
                onChange={set('recovery_percentage')}
              />
            </div>
          )}
        </div>
      </div>
      <div className="flex gap-2 justify-end mt-2">
        <button onClick={() => { setDraft(leak); setEditing(false) }} className="px-3 py-1.5 text-xs text-slate-600">Cancelar</button>
        <button onClick={() => { onChange(draft); setEditing(false) }} className="px-3 py-1.5 bg-[#3B82F6] text-white text-xs rounded-lg">Guardar</button>
      </div>
    </div>
  )
  return (
    <div className="border border-slate-200 rounded-xl p-3 hover:border-slate-300 cursor-pointer group" onClick={() => setEditing(true)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-slate-800 text-sm break-words">{leak.name}</span>
            <ConfidenceBadge level={leak.confidence} />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {leak.category && <span className="bg-red-50 text-red-700 px-2 py-0.5 rounded">{LEAK_CAT_LABELS[leak.category]}</span>}
            {leak.monthly_amount != null ? (
              <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{leak.monthly_amount.toLocaleString('es-ES')} €/mes</span>
            ) : (
              <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-medium" title="Sin importe → la fuga no sumará al total de fugas de ingreso. Haz clic para añadir.">Sin importe — haz clic para añadir</span>
            )}
            {leak.is_recoverable && leak.recovery_percentage != null && <span className="bg-green-50 text-green-700 px-2 py-0.5 rounded">{leak.recovery_percentage}% recuperable</span>}
            {!leak.is_recoverable && <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded">No recuperable</span>}
          </div>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onDelete() }} className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded text-xs">✕</button>
      </div>
    </div>
  )
}

function InterviewCard({ interview, onDelete, onChange }: { interview: AIExtractedInterview; onDelete: () => void; onChange: (i: AIExtractedInterview) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(interview)
  const set = (key: keyof AIExtractedInterview) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const val = e.target.type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value
    setDraft((d) => ({ ...d, [key]: val || null }))
  }
  if (editing) return (
    <div className="border-2 border-[#3B82F6] rounded-xl p-4 bg-blue-50/30">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="text-xs text-slate-500 block mb-0.5">Nombre *</label>
          <input className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.interviewee_name} onChange={(e) => setDraft(d => ({...d, interviewee_name: e.target.value}))} />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Rol</label>
          <input className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.interviewee_role ?? ''} onChange={set('interviewee_role')} />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Departamento</label>
          <input className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.interviewee_department ?? ''} onChange={set('interviewee_department')} />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Tipo</label>
          <select className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.interview_type ?? ''} onChange={set('interview_type')}>
            <option value="">— Sin tipo —</option>
            <option value="executive">Ejecutivo</option>
            <option value="operative">Operativo</option>
            <option value="validation">Validación</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Credibilidad</label>
          <select className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.data_credibility ?? ''} onChange={set('data_credibility')}>
            <option value="">— Sin valorar —</option>
            <option value="high">Alta</option>
            <option value="medium">Media</option>
            <option value="low">Baja</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-0.5">Duración (min)</label>
          <input type="number" min={1} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]" value={draft.duration_minutes ?? ''} onChange={set('duration_minutes')} />
        </div>
      </div>
      <div className="flex gap-2 justify-end mt-2">
        <button onClick={() => { setDraft(interview); setEditing(false) }} className="px-3 py-1.5 text-xs text-slate-600">Cancelar</button>
        <button onClick={() => { onChange(draft); setEditing(false) }} className="px-3 py-1.5 bg-[#3B82F6] text-white text-xs rounded-lg">Guardar</button>
      </div>
    </div>
  )
  return (
    <div className="border border-slate-200 rounded-xl p-3 hover:border-slate-300 cursor-pointer group" onClick={() => setEditing(true)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-slate-800 text-sm">{interview.interviewee_name}</span>
            {interview.interviewee_role && <span className="text-xs text-slate-400">{interview.interviewee_role}</span>}
            <ConfidenceBadge level={interview.confidence} />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {interview.interview_type && <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded">{INTERVIEW_TYPE_LABELS[interview.interview_type]}</span>}
            {interview.data_credibility && <span className={`px-2 py-0.5 rounded ${CREDIBILITY_COLORS[interview.data_credibility]}`}>Credibilidad {CREDIBILITY_LABELS[interview.data_credibility]}</span>}
            {interview.duration_minutes != null && <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{interview.duration_minutes} min</span>}
            {interview.interviewee_department && <span className="bg-slate-50 text-slate-500 px-2 py-0.5 rounded">{interview.interviewee_department}</span>}
          </div>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onDelete() }} className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded text-xs">✕</button>
      </div>
    </div>
  )
}

export function Step3OpportunitiesLeakages({ opportunities, leakages, interviews, onChangeOpportunities, onChangeLeakages, onChangeInterviews }: Props) {
  const [guideType, setGuideType] = useState<InterviewType | null>(null)

  return (
    <div className="flex flex-col gap-6">

      {/* ── Guía de preguntas ── */}
      <div>
        <div className="flex gap-2 mb-3 flex-wrap">
          <span className="text-xs text-slate-500 self-center">Guía para próxima entrevista:</span>
          {(['executive', 'operative', 'validation'] as const).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setGuideType(prev => prev === t ? null : t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                guideType === t
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
              }`}
            >
              {t === 'executive' ? 'Ejecutiva' : t === 'operative' ? 'Operativa' : 'Validación'}
            </button>
          ))}
        </div>
        <InterviewQuestionGuide interviewType={guideType} />
      </div>

      <div>
        <h3 className="font-semibold text-slate-800 text-sm mb-3">
          Oportunidades de mejora <span className="font-normal text-slate-400">({opportunities.length})</span>
        </h3>
        {opportunities.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4 border border-dashed border-slate-200 rounded-xl">Sin oportunidades extraídas.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {opportunities.map((opp, i) => (
              <OppCard key={opp.name} opp={opp} onDelete={() => onChangeOpportunities(opportunities.filter((_, idx) => idx !== i))} onChange={(o) => onChangeOpportunities(opportunities.map((x, idx) => idx === i ? o : x))} />
            ))}
          </div>
        )}
      </div>
      <div>
        <h3 className="font-semibold text-slate-800 text-sm mb-3">
          Fugas de ingresos <span className="font-normal text-slate-400">({leakages.length})</span>
        </h3>
        {leakages.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4 border border-dashed border-slate-200 rounded-xl">Sin fugas extraídas.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {leakages.map((leak, i) => (
              <LeakageCard key={leak.name} leak={leak} onDelete={() => onChangeLeakages(leakages.filter((_, idx) => idx !== i))} onChange={(l) => onChangeLeakages(leakages.map((x, idx) => idx === i ? l : x))} />
            ))}
          </div>
        )}
      </div>
      <div>
        <h3 className="font-semibold text-slate-800 text-sm mb-3">
          Entrevistados detectados <span className="font-normal text-slate-400">({interviews.length})</span>
        </h3>
        {interviews.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4 border border-dashed border-slate-200 rounded-xl">No se detectaron entrevistados en la transcripción.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {interviews.map((interview, i) => (
              <InterviewCard key={interview.interviewee_name} interview={interview} onDelete={() => onChangeInterviews(interviews.filter((_, idx) => idx !== i))} onChange={(iv) => onChangeInterviews(interviews.map((x, idx) => idx === i ? iv : x))} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
