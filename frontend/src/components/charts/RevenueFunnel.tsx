import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { RevenueLeakage } from '@/types'
import { formatCurrency } from '@/utils/format'
import { useCountUp } from '@/hooks/useCountUp'

interface RevenueFunnelProps {
  leakages: RevenueLeakage[]
  revenuePotential?: number
}

const CATEGORY_LABEL: Record<string, string> = {
  unbilled_hours:        'Horas no facturadas',
  lost_leads:            'Leads perdidos',
  lost_renewals:         'Renovaciones perdidas',
  uncollected:           'Impagos',
  unbilled_services:     'Servicios no facturados',
  uncontrolled_discounts:'Descuentos sin control',
}

const CRACK_COLORS = ['#EF4444', '#F97316', '#F59E0B', '#94A3B8', '#94A3B8']

// ── Individual leakage label — own hook instance per leakage ─────────────────

function LeakageLabel({
  leak,
  index,
  isLeft,
  labelX,
  labelY,
  labelWidth,
  color,
}: {
  leak: RevenueLeakage
  index: number
  isLeft: boolean
  labelX: number
  labelY: number
  labelWidth: number
  color: string
}) {
  const amount = Number(leak.annual_amount ?? 0)
  const animated = useCountUp(amount, 1200 + index * 100)

  return (
    <foreignObject x={labelX} y={labelY} width={labelWidth} height={80}>
      <motion.div
        initial={{ opacity: 0, x: isLeft ? 6 : -6 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.25 + index * 0.12 }}
        style={{
          fontFamily: 'Inter',
          textAlign: isLeft ? 'right' : 'left',
          lineHeight: 1.35,
        }}
      >
        <div style={{ fontSize: 8, color: '#94A3B8', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 500 }}>
          {CATEGORY_LABEL[leak.category ?? ''] ?? leak.category}
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, color, letterSpacing: '-0.02em', marginTop: 1 }}>
          −{formatCurrency(animated)}/año
        </div>
        <div style={{ fontSize: 9, color: '#CBD5E1', marginTop: 1 }}>
          {leak.name}
        </div>
      </motion.div>
    </foreignObject>
  )
}

// ── RecoverableTotal — animates last after all cracks ────────────────────────

function RecoverableTotal({ value, delay }: { value: number; delay: number }) {
  const animated = useCountUp(value, 1200)
  return (
    <motion.text
      x={0} y={0}
      textAnchor="middle"
      fill="#10B981"
      fontSize={16}
      fontWeight="300"
      fontFamily="Inter"
      letterSpacing="-0.03em"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay }}
    >
      {formatCurrency(animated)}
    </motion.text>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export function RevenueFunnel({ leakages, revenuePotential }: RevenueFunnelProps) {
  const containerRef     = useRef<HTMLDivElement>(null)
  const [containerW,     setContainerW]     = useState(560)
  const [selectedLeakId, setSelectedLeakId] = useState<string | null>(null)

  // Responsive: observe container width and recompute geometry
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width
      if (w && w > 0) setContainerW(Math.floor(w))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const totalLeakage     = leakages.reduce((s, l) => s + Number(l.annual_amount ?? 0), 0)
  const totalRecoverable = leakages
    .filter(l => l.is_recoverable)
    .reduce((s, l) => s + Number(l.annual_amount ?? 0) * (Number(l.recovery_percentage ?? 100) / 100), 0)
  const potential   = revenuePotential ?? null
  const sorted      = [...leakages].sort((a, b) => Number(b.annual_amount ?? 0) - Number(a.annual_amount ?? 0))
  const animatedGap = useCountUp(totalLeakage, 1800)

  if (leakages.length === 0) return null

  // ── Responsive geometry ───────────────────────────────────────────────────
  const W          = containerW
  const rowH       = 80
  const H          = 80 + sorted.length * rowH + 60
  // Funnel width scales with container, capped so it doesn't look silly on huge screens
  const funnelTopW  = Math.min(380, W * 0.68)
  const funnelBotW  = Math.max(80, funnelTopW * 0.42)
  const topY        = 52
  const bottomY     = H - 44
  const funnelH     = bottomY - topY
  const cx          = W / 2
  // Label area gets the remaining space left/right of funnel
  const labelWidth  = Math.max(80, (W - funnelTopW) / 2 - 24)

  const getSideX = (y: number, side: 'left' | 'right') => {
    const t    = (y - topY) / funnelH
    const half = (funnelTopW / 2) * (1 - t) + (funnelBotW / 2) * t
    return side === 'left' ? cx - half : cx + half
  }

  const recoverableBottomValue = totalRecoverable > 0
    ? totalRecoverable
    : potential != null ? potential - totalLeakage : totalLeakage
  const recoverableLabelDelay  = 0.4 + sorted.length * 0.12 + 0.4

  return (
    <div className="bg-surface-0 px-8 pt-8 pb-10">

      <p className="label mb-1">Análisis de fugas de ingreso</p>
      <p className="text-base font-semibold text-ink mb-6">
        Dónde se escapan los ingresos que ya son vuestros
      </p>

      <div ref={containerRef} className="w-full">
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          className="block"
          style={{ width: '100%', height: 'auto' }}
        >
          {/* Top label */}
          <text x={cx} y={14} textAnchor="middle"
            fill="#94A3B8" fontSize={9} fontWeight="500" fontFamily="Inter"
            letterSpacing="0.1em" style={{ textTransform: 'uppercase' }}>
            {potential != null ? 'REVENUE POTENCIAL' : 'FUGA TOTAL DETECTADA'}
          </text>
          <text x={cx} y={30} textAnchor="middle"
            fill="#1E293B" fontSize={16} fontWeight="300" fontFamily="Inter"
            letterSpacing="-0.03em">
            {formatCurrency(potential ?? totalLeakage)}
          </text>
          <text x={cx} y={44} textAnchor="middle"
            fill="#94A3B8" fontSize={9} fontFamily="Inter">
            por año
          </text>

          {/* Funnel body */}
          <motion.path
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, ease: [0, 0, 0.2, 1] }}
            d={`M ${cx - funnelTopW / 2} ${topY} L ${cx + funnelTopW / 2} ${topY} L ${cx + funnelBotW / 2} ${bottomY} L ${cx - funnelBotW / 2} ${bottomY} Z`}
            fill="#F1F5F9"
          />

          {/* Crack lines */}
          {sorted.map((leak, i) => {
            const segH     = funnelH / sorted.length
            const crackY   = topY + segH * i + segH / 2
            const leftX    = getSideX(crackY, 'left')
            const rightX   = getSideX(crackY, 'right')
            const amount   = Number(leak.annual_amount ?? 0)
            const pct      = sorted[0]?.annual_amount ? amount / Number(sorted[0].annual_amount) : 0
            const crackLen = 32 + pct * 48
            const color    = CRACK_COLORS[i] ?? '#94A3B8'
            const isLeft   = i % 2 === 0
            const lineEndX = isLeft ? leftX - crackLen : rightX + crackLen
            const labelX   = isLeft
              ? leftX - crackLen - labelWidth - 8
              : rightX + crackLen + 8

            const isSelected = selectedLeakId === leak.id
            return (
              <g
                key={leak.id}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedLeakId(prev => prev === leak.id ? null : leak.id)}
              >
                <motion.line
                  x1={isLeft ? leftX : rightX} y1={crackY}
                  x2={lineEndX}                y2={crackY - 6}
                  stroke={color} strokeWidth={isSelected ? 2.5 : 1.5} strokeDasharray="5 3"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.15 + i * 0.12, ease: [0, 0, 0.2, 1] }}
                />
                <motion.circle
                  cx={isLeft ? leftX : rightX} cy={crackY} r={isSelected ? 5 : 3.5}
                  fill={color}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.1 + i * 0.12, ease: [0, 0, 0.2, 1] }}
                />
                <LeakageLabel
                  leak={leak}
                  index={i}
                  isLeft={isLeft}
                  labelX={labelX}
                  labelY={crackY - 28}
                  labelWidth={labelWidth}
                  color={color}
                />
              </g>
            )
          })}

          {/* Bottom recoverable label */}
          <text x={cx} y={bottomY + 18} textAnchor="middle"
            fill="#94A3B8" fontSize={9} fontWeight="500" fontFamily="Inter"
            letterSpacing="0.1em" style={{ textTransform: 'uppercase' }}>
            {totalRecoverable > 0 ? 'RECUPERABLE' : potential != null ? 'REVENUE RECIBIDO' : 'DETECTADO'}
          </text>
          <g transform={`translate(${cx}, ${bottomY + 36})`}>
            <RecoverableTotal value={recoverableBottomValue} delay={recoverableLabelDelay} />
          </g>
        </svg>
      </div>

      {/* Expanded leakage detail card */}
      <AnimatePresence>
        {selectedLeakId && (() => {
          const leak = sorted.find(l => l.id === selectedLeakId)
          if (!leak) return null
          const color = CRACK_COLORS[sorted.indexOf(leak)] ?? '#94A3B8'
          const recovPct = Number(leak.recovery_percentage ?? 100)
          const r = 22, circ = 2 * Math.PI * r
          const dash = Math.min(recovPct, 100) / 100 * circ
          return (
            <motion.div
              key={selectedLeakId}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0, 0, 0.2, 1] }}
              className="mt-4 rounded-2xl border p-5 flex gap-5 items-start"
              style={{ borderColor: color + '40', background: color + '08' }}
            >
              {/* Recovery arc */}
              <div className="shrink-0 flex flex-col items-center gap-1">
                <svg width={56} height={56} style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx={28} cy={28} r={r} fill="none" stroke="#E2E8F0" strokeWidth={4} />
                  <circle cx={28} cy={28} r={r} fill="none" stroke={color} strokeWidth={4}
                    strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" />
                </svg>
                <span className="text-[10px] font-bold" style={{ color, marginTop: -4 }}>{recovPct}%</span>
                <span className="text-[9px] text-slate-400 uppercase tracking-wide">recup.</span>
              </div>
              {/* Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-sm font-bold text-slate-800">{leak.name}</p>
                  {leak.is_recoverable ? (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">Recuperable</span>
                  ) : (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">No recuperable</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mb-2">
                  {CATEGORY_LABEL[leak.category ?? ''] ?? leak.category} · <span className="font-semibold" style={{ color }}>{formatCurrency(Number(leak.annual_amount ?? 0))}/año</span>
                </p>
                {leak.evidence && (
                  <p className="text-xs text-slate-600 leading-relaxed italic">"{leak.evidence}"</p>
                )}
              </div>
              <button
                onClick={() => setSelectedLeakId(null)}
                className="text-slate-300 hover:text-slate-500 transition-colors shrink-0 text-xs mt-0.5"
              >✕</button>
            </motion.div>
          )
        })()}
      </AnimatePresence>

      {/* Total impact declaration */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="mt-8 pt-6 border-t border-border-subtle text-center"
      >
        <p className="label mb-2">Ingresos no capturados</p>
        <p className="text-5xl font-light tracking-tight tabular-nums text-red-500">
          {formatCurrency(animatedGap)}
        </p>
        <p className="label mt-2">por año · ingresos que ya son vuestros</p>
      </motion.div>
    </div>
  )
}
