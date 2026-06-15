import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import type { DataFlow } from '@/types'

interface EdgeDetailPopoverProps {
  flow: DataFlow
  fields?: string[]
  screenX: number
  screenY: number
  onClose: () => void
}

const METHOD_LABEL: Record<string, string> = {
  api:       'API / Auto',
  automatic: 'API / Auto',
  copy_paste:'Copiar y pegar',
  email:     'Email',
  verbal:    'Verbal',
}

const METHOD_ICON: Record<string, string> = {
  api:       'API',
  automatic: 'Auto',
  copy_paste:'C/P',
  email:     'Email',
  verbal:    'Verbal',
}

const RISK_LABEL: Record<string, string> = {
  low:    'Bajo',
  medium: 'Medio',
  high:   'Alto',
}

const RISK_COLOR: Record<string, string> = {
  low:    '#10B981',
  medium: '#F59E0B',
  high:   '#EF4444',
}

export function EdgeDetailPopover({ flow, fields = [], screenX, screenY, onClose }: EdgeDetailPopoverProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [onClose])

  const PANEL_W = 308
  const left = Math.min(screenX + 10, window.innerWidth - PANEL_W - 8)
  const top  = Math.min(screenY + 10, window.innerHeight - 420)

  const latency  = Number(flow.latency_hours ?? 0)
  const isManual = flow.is_manual_transfer
    && flow.transfer_method !== 'api'
    && flow.transfer_method !== 'automatic'
  const method   = flow.transfer_method ?? null
  const risk     = flow.error_risk ?? null

  const latencyPct   = Math.min(100, (latency / 24) * 100)
  const latencyColor = latency === 0 ? '#10B981' : latency < 4 ? '#F59E0B' : '#EF4444'
  const riskColor    = risk ? (RISK_COLOR[risk] ?? '#94A3B8') : '#94A3B8'

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.92, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 8 }}
      transition={{ duration: 0.15, ease: [0, 0, 0.2, 1] }}
      className="fixed z-50 overflow-hidden rounded-2xl shadow-2xl"
      style={{ left, top, width: PANEL_W, border: '1px solid rgba(15,31,56,0.18)' }}
    >
      {/* ── Header dark-navy ─────────────────────────────────────────────── */}
      <div style={{ background: '#0F1F38' }} className="px-4 pt-3.5 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5 min-w-0">
            {isManual ? (
              <span className="inline-flex items-center gap-1 bg-red-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest w-fit">
                Transferencia manual
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 bg-emerald-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest w-fit">
                Automatizado
              </span>
            )}
            <p className="text-white font-bold text-sm leading-tight break-words">
              {flow.data_name || 'Flujo de datos'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-white transition-colors text-sm leading-none shrink-0 mt-1"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="bg-white p-4 space-y-4">

        {/* ── Inventario de campos — zero-click ────────────────────────────── */}
        {fields.length > 0 && (
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">
              Campos transferidos · <span className="text-slate-600">{fields.length}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {fields.map((f, i) => (
                <span
                  key={i}
                  className="text-[10px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 leading-none"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Métricas en 3 columnas ────────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-2">
          {/* Método */}
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-center">
            <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">Método</p>
            <div className="text-xl leading-none mb-1">{METHOD_ICON[method ?? ''] ?? '—'}</div>
            <p className="text-[9px] font-semibold text-slate-600 leading-tight">
              {METHOD_LABEL[method ?? ''] ?? 'N/A'}
            </p>
          </div>

          {/* Riesgo */}
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-center">
            <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">Riesgo</p>
            <p className="text-xl font-black leading-none tabular-nums" style={{ color: riskColor }}>
              {risk ? RISK_LABEL[risk] : '—'}
            </p>
          </div>

          {/* Latencia */}
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-center">
            <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">Latencia</p>
            <p className="text-xl font-black leading-none tabular-nums" style={{ color: latencyColor }}>
              {latency > 0 ? `${latency}h` : '< 1h'}
            </p>
          </div>
        </div>

        {/* Barra de latencia */}
        {latency > 0 && (
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden -mt-1">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.max(latencyPct, 3)}%`, background: latencyColor }}
            />
          </div>
        )}

        {/* ── Hallazgo de auditoría ─────────────────────────────────────────── */}
        {isManual && (
          <div
            className="rounded-xl px-3 py-2.5"
            style={{ background: '#FEF2F2', borderLeft: '4px solid #DC2626' }}
          >
            <p className="text-[9px] font-black uppercase tracking-widest text-red-600 mb-1">
              Hallazgo de auditoría
            </p>
            <p className="text-[11px] text-red-800 leading-snug">
              {fields.length > 0
                ? `${fields.length} campo${fields.length > 1 ? 's' : ''} transferido${fields.length > 1 ? 's' : ''} manualmente. Exposición a reentrada de datos, errores y pérdida de trazabilidad.`
                : 'Transferencia manual sin automatización. Riesgo de pérdida o error de datos en cada ejecución del proceso.'}
            </p>
          </div>
        )}

        {/* Notas */}
        {flow.notes && (
          <p className="text-[10px] text-slate-500 italic leading-snug border-t border-slate-100 pt-2">
            {flow.notes}
          </p>
        )}
      </div>
    </motion.div>
  )
}
