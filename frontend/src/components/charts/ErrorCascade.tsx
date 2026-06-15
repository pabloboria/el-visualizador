import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect, useRef } from 'react'
import type { Process } from '@/types'
import { formatCurrency } from '@/utils/format'
import { useCountUp } from '@/hooks/useCountUp'

interface ErrorCascadeProps {
  processes: Process[]
}

const FREQ_LABEL: Record<string, string> = {
  daily:    'día',
  weekly:   'semana',
  monthly:  'mes',
  per_event:'evento',
}

function normalizeToMonthly(value: number, frequency: string | null): number {
  switch (frequency) {
    case 'daily':   return value * 22
    case 'weekly':  return value * 4.3
    case 'monthly': return value
    default:        return value
  }
}

// ── Componente de paso de cascada — tipografía como diseño ──────────────────
function CascadeStep({
  label,
  value,
  sub,
  emphasis,
  delay,
}: {
  label: string
  value: string
  sub?: string
  emphasis?: boolean  // solo el paso final (coste) se resalta en rojo
  delay: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3, ease: [0, 0, 0.2, 1] }}
      className="flex flex-col items-start min-w-[90px]"
    >
      {/* Label — tracked uppercase, mínimo */}
      <p className="label mb-1.5">
        {label}
      </p>

      {/* Valor — protagonista tipográfico */}
      <p
        className="text-2xl font-light tabular-nums leading-none"
        style={{
          color: emphasis ? '#EF4444' : '#1E293B',
          letterSpacing: '-0.03em',
        }}
      >
        {value}
      </p>

      {/* Sub — información complementaria */}
      {sub && (
        <p className="text-2xs text-ink-tertiary mt-1">
          {sub}
        </p>
      )}
    </motion.div>
  )
}

// ── Separador entre pasos — hairline con rate encima ───────────────────────
function StepSeparator({ label, delay }: { label?: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scaleX: 0 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={{ delay, duration: 0.25, transformOrigin: 'left' }}
      className="flex flex-col items-center justify-center mx-3 shrink-0 pt-4"
    >
      {label && (
        <p className="label mb-1.5 whitespace-nowrap">
          {label}
        </p>
      )}
      {/* Flecha hairline — slate, no roja */}
      <svg width="32" height="10" viewBox="0 0 32 10" fill="none">
        <line x1="0" y1="5" x2="26" y2="5" stroke="#CBD5E1" strokeWidth="1" />
        <path d="M22 1.5 L29.5 5 L22 8.5" stroke="#CBD5E1" strokeWidth="1" strokeLinejoin="round" fill="none" />
      </svg>
    </motion.div>
  )
}

// ── Cascada de un proceso ──────────────────────────────────────────────────
function ProcessCascade({ process, isLast, baseDelay }: {
  process: Process
  isLast: boolean
  baseDelay: number
}) {
  const vol       = process.volume_per_period
  const errorRate = process.error_rate_monthly
  const avgCost   = process.avg_error_cost
  const annualCost= process.annual_cost_errors
  const freq      = process.frequency

  const volMonthly     = vol != null ? normalizeToMonthly(vol, freq) : null
  const errorsMonthly  = volMonthly != null && errorRate != null
    ? Math.round(volMonthly * errorRate / 100)
    : null

  const totalAnimated  = useCountUp(Number(annualCost ?? 0), 1400)

  return (
    <div className={`py-7 ${!isLast ? 'border-b border-border-subtle' : ''}`}>
      {/* Nombre del proceso — ancla tipográfica */}
      <div className="flex items-baseline justify-between mb-5">
        <p className="text-sm font-medium text-ink">{process.name}</p>
        {annualCost != null && annualCost > 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: baseDelay + 0.5 }}
            className="text-xs tabular-nums text-red-500 font-medium tracking-tight"
          >
            {formatCurrency(annualCost)}/año
          </motion.p>
        )}
      </div>

      {/* Cadena de pasos */}
      <div className="flex items-start gap-0 overflow-x-auto pb-2">

        {/* Paso 1: Volumen */}
        {volMonthly != null && (
          <>
            <CascadeStep
              label="Volumen"
              value={`${Math.round(volMonthly)}`}
              sub={`oper./${FREQ_LABEL[freq ?? 'monthly'] ?? 'mes'}`}
              delay={baseDelay}
            />
            {errorRate != null && (
              <StepSeparator
                label={`${errorRate}% error`}
                delay={baseDelay + 0.08}
              />
            )}
          </>
        )}

        {/* Paso 2: Errores/mes */}
        {errorsMonthly != null && (
          <>
            <CascadeStep
              label="Errores / mes"
              value={`${errorsMonthly}`}
              sub="identificados"
              delay={baseDelay + 0.16}
            />
            {avgCost != null && (
              <StepSeparator
                label={`${formatCurrency(avgCost)}/error`}
                delay={baseDelay + 0.24}
              />
            )}
          </>
        )}

        {/* Paso 3: Solo tasa de error si no hay volumen */}
        {volMonthly == null && errorRate != null && (
          <>
            <CascadeStep
              label="Tasa de error"
              value={`${errorRate}%`}
              sub="mensual"
              delay={baseDelay}
            />
            <StepSeparator delay={baseDelay + 0.08} />
          </>
        )}

        {/* Paso final: Coste anual — único elemento con énfasis rojo */}
        {annualCost != null && annualCost > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: baseDelay + 0.32, duration: 0.3, ease: [0, 0, 0.2, 1] }}
            className="flex flex-col items-start min-w-[110px]"
          >
            {/* Acento de 2px a la izquierda — señal visual sutil */}
            <div className="flex items-start gap-3 pl-0">
              <div className="w-0.5 h-full self-stretch bg-red-400 rounded-full shrink-0 mt-1" style={{ minHeight: 48 }} />
              <div>
                <p className="label text-red-400 mb-1.5">
                  Coste anual
                </p>
                <p className="text-2xl font-light tabular-nums text-red-500 leading-none" style={{ letterSpacing: '-0.03em' }}>
                  {formatCurrency(totalAnimated)}
                </p>
                <p className="text-2xs text-red-300 mt-1">quemados / año</p>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}

// ── Componente principal ───────────────────────────────────────────────────
export function ErrorCascade({ processes }: ErrorCascadeProps) {
  const errorProcesses = processes.filter(
    (p) =>
      (p.error_rate_monthly != null && p.error_rate_monthly > 0) ||
      (p.annual_cost_errors != null && p.annual_cost_errors > 0)
  )

  if (errorProcesses.length === 0) return null

  const totalAnnualErrors = errorProcesses.reduce(
    (s, p) => s + Number(p.annual_cost_errors ?? 0), 0
  )
  const animatedTotal = useCountUp(totalAnnualErrors, 1600)

  // Mostrar/ocultar contador
  const [counterVisible, setCounterVisible] = useState(true)

  // Efecto milestone: vibración + flash rojo al cruzar cada €1.000
  const prevMilestoneRef = useRef(0)
  const [milestoneFlash, setMilestoneFlash] = useState(false)

  useEffect(() => {
    if (animatedTotal === 0) {
      prevMilestoneRef.current = 0
      return
    }
    const milestone = Math.floor(animatedTotal / 1000)
    if (milestone > prevMilestoneRef.current) {
      prevMilestoneRef.current = milestone
      setMilestoneFlash(true)
      const t = setTimeout(() => setMilestoneFlash(false), 400)
      return () => clearTimeout(t)
    }
  }, [animatedTotal])

  return (
    // Superficie limpia — sin borde, sin sombra, solo espacio
    <div className="w-full bg-surface-0 px-8 pt-8 pb-6">

      {/* ── Encabezado con número de impacto ─────────────────────────────── */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="label mb-1">
            Cascada de errores operativos
          </p>
          <p className="text-base font-semibold text-ink">
            {errorProcesses.length} proceso{errorProcesses.length > 1 ? 's' : ''} con coste de error medible
          </p>
        </div>

        {/* Total global — número en rojo como ancla */}
        {totalAnnualErrors > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex flex-col items-end shrink-0 ml-8 gap-1.5"
          >
            {/* Botón mostrar/ocultar */}
            <button
              onClick={() => setCounterVisible(v => !v)}
              className="text-[10px] text-slate-400 hover:text-slate-600 transition-colors border border-slate-200 rounded-full px-2.5 py-0.5 bg-white hover:bg-slate-50"
            >
              {counterVisible ? 'Ocultar' : 'Mostrar'} contador
            </button>

            <AnimatePresence>
              {counterVisible && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0, 0, 0.2, 1] }}
                  className="text-right overflow-hidden"
                >
                  <p className="label text-red-400 mb-0.5">
                    Total errores / año
                  </p>
                  <motion.p
                    className="text-3xl font-light tabular-nums"
                    animate={milestoneFlash
                      ? { color: ['#EF4444', '#DC2626', '#ffffff', '#DC2626', '#EF4444'], x: [0, -3, 3, -2, 2, 0] }
                      : { color: '#EF4444', x: 0 }
                    }
                    transition={{ duration: 0.35, ease: 'easeInOut' }}
                    style={{ letterSpacing: '-0.03em' }}
                  >
                    {formatCurrency(animatedTotal)}
                  </motion.p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Divider sutil */}
      <div className="border-t border-border-subtle mt-6" />

      {/* ── Cascada por proceso ──────────────────────────────────────────── */}
      {errorProcesses.map((p, i) => (
        <ProcessCascade
          key={p.id}
          process={p}
          isLast={i === errorProcesses.length - 1}
          baseDelay={i * 0.08}
        />
      ))}
    </div>
  )
}
