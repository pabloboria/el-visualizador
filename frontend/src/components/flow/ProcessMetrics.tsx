import { motion } from 'framer-motion'
import type { Process } from '@/types'
import type { FlowMode } from '@/hooks/useProcessFlow'
import { formatCurrency, hoursToFTE, formatPercent } from '@/utils/format'
import { colors } from '@/styles/theme'

interface ProcessMetricsProps {
  process: Process
  mode: FlowMode
}

export function ProcessMetrics({ process, mode }: ProcessMetricsProps) {
  const isTobe = mode === 'tobe'

  const asisHours = Number(process.total_hours_week ?? 0)
  const tobeHours = Number(process.target_hours_week ?? process.total_hours_week ?? 0)
  const hours     = isTobe ? tobeHours : asisHours

  const asisCost = Number(process.total_annual_cost ?? 0)
  const tobeCost = (() => {
    if (asisHours === 0) return asisCost   // sin datos suficientes, no calcular ratio
    if (tobeHours === 0) return 0          // proceso eliminado en TO-BE
    return (tobeHours / asisHours) * asisCost
  })()
  const cost = isTobe ? tobeCost : asisCost

  const errorRate = isTobe
    ? (process.target_error_rate_monthly ?? process.error_rate_monthly)
    : process.error_rate_monthly

  const workH   = hours * 0.7
  const waitH   = hours * 0.3

  return (
    <motion.div
      key={mode}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="grid grid-cols-3 gap-2 px-4 py-2 bg-slate-50 border-t border-slate-100"
    >
      {/* Coste anual */}
      <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="w-0.5 self-stretch rounded-full shrink-0" style={{ background: colors.danger }} />
        <div className="min-w-0">
          <p className="text-[9px] uppercase tracking-widest text-slate-400 font-semibold leading-none mb-0.5">Coste anual</p>
          <p className="text-sm font-bold tabular-nums text-slate-900 leading-none">
            {formatCurrency(cost)}
            {isTobe && tobeHours !== asisHours && (
              <span className="text-[10px] font-normal text-emerald-600 ml-1.5">↓ {formatCurrency(asisCost)}</span>
            )}
          </p>
          <p className="text-[10px] text-slate-400 leading-none mt-0.5">{hoursToFTE(hours)} FTE · {hours.toFixed(0)}h/sem</p>
        </div>
      </div>

      {/* Tiempo / semana */}
      <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="w-0.5 self-stretch rounded-full shrink-0" style={{ background: colors.accent }} />
        <div className="min-w-0 w-full">
          <p className="text-[9px] uppercase tracking-widest text-slate-400 font-semibold leading-none mb-0.5">Tiempo / semana</p>
          <p className="text-sm font-bold tabular-nums text-slate-900 leading-none">
            {hours.toFixed(0)}<span className="text-xs font-normal text-slate-400 ml-0.5">h</span>
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <div className="h-0.5 w-16 bg-slate-100 rounded-full shrink-0">
              <div className="h-0.5 rounded-full" style={{ width: '70%', background: colors.accent }} />
            </div>
            <p className="text-[10px] text-slate-400 whitespace-nowrap">{workH.toFixed(0)}h · <span className="text-amber-500">{waitH.toFixed(0)}h espera</span></p>
          </div>
        </div>
      </div>

      {/* Tercera métrica */}
      <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        {process.growth_bottleneck_at_percent != null ? (
          <>
            <div className="w-0.5 self-stretch rounded-full shrink-0 bg-amber-400" />
            <div>
              <p className="text-[9px] uppercase tracking-widest text-slate-400 font-semibold leading-none mb-0.5">Alerta crecimiento</p>
              <p className="text-sm font-bold text-amber-600 leading-none">+{process.growth_bottleneck_at_percent}%</p>
              <p className="text-[10px] text-slate-400 mt-0.5">hasta colapso</p>
            </div>
          </>
        ) : process.customer_wait_days != null ? (
          <>
            <div className="w-0.5 self-stretch rounded-full shrink-0 bg-blue-400" />
            <div>
              <p className="text-[9px] uppercase tracking-widest text-slate-400 font-semibold leading-none mb-0.5">Experiencia cliente</p>
              <p className="text-sm font-bold text-blue-700 leading-none">{process.customer_wait_days}d espera</p>
              {process.customer_abandonment_rate != null && (
                <p className="text-[10px] text-red-500 mt-0.5">{formatPercent(process.customer_abandonment_rate)} abandona</p>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="w-0.5 self-stretch rounded-full shrink-0" style={{ background: colors.warning }} />
            <div>
              <p className="text-[9px] uppercase tracking-widest text-slate-400 font-semibold leading-none mb-0.5">Tasa de error</p>
              <p className="text-sm font-bold tabular-nums text-slate-900 leading-none">
                {errorRate != null ? String(errorRate) : '—'}
                {errorRate != null && <span className="text-xs font-normal text-slate-400 ml-0.5">/mes</span>}
              </p>
              {process.avg_error_cost != null && (
                <p className="text-[10px] text-slate-400 mt-0.5">{formatCurrency(process.avg_error_cost)} por error</p>
              )}
            </div>
          </>
        )}
      </div>
    </motion.div>
  )
}
