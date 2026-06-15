import { memo, useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Handle, Position, type NodeProps } from 'reactflow'
import { motion, useMotionValue, useTransform, animate as fmAnimate } from 'framer-motion'
import type { ProcessStepRich } from '@/types'
import type { FlowMode } from '@/hooks/useProcessFlow'
import { colors } from '@/styles/theme'
import { formatHours } from '@/utils/format'
import { AppIcon } from '@/components/flow/nodes/AppIcon'
import { CRITICAL_MINUTES, TIMELINE_NODE_HEIGHT } from '@/utils/layoutFlow'

interface StepCostData {
  humanCostAnnual: number
  errorCostAnnual: number
  totalCostAnnual: number
  volumeMonthly: number
  errorRateMonthly: number
  avgErrorCost: number
}

interface StepNodeData {
  step: ProcessStepRich
  mode: FlowMode
  borderColor: string
  background: string
  opacity: number
  nodeWidth: number
  nodeHeight?: number
  waitMinutes?: number
  raceState?: 'idle' | 'active' | 'past'
  raceStepDurationSecs?: number
  riskLevel?: 'spof' | 'bottleneck' | 'error' | null
  costData?: StepCostData
}

function fmtK(n: number): string {
  if (n >= 1_000_000) return `€${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `€${Math.round(n / 1_000)}K`
  return `€${Math.round(n)}`
}

export const StepNode = memo(({ data, selected }: NodeProps<StepNodeData>) => {
  const { step, mode, borderColor, opacity, nodeWidth = 200, waitMinutes = 0 } = data
  const nodeHeight           = data.nodeHeight ?? TIMELINE_NODE_HEIGHT
  const isRaceActive         = data.raceState === 'active'
  const isRacePast           = data.raceState === 'past'
  const isRaceIdle           = data.raceState === 'idle'
  const raceStepDurationSecs = data.raceStepDurationSecs ?? 2
  const inRaceMode           = isRaceActive || isRacePast

  const [hovered, setHovered] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null)

  const isEliminated = mode === 'tobe' && step.to_be_is_eliminated
  const isAutomated  = mode === 'tobe' ? step.to_be_is_automated : !step.is_manual

  const duration = mode === 'tobe'
    ? (step.to_be_duration_minutes ?? step.avg_duration_minutes)
    : step.avg_duration_minutes

  const totalMinutes = Number(duration ?? 0) + (mode === 'asis' ? Number(step.wait_time_minutes ?? 0) : 0)
  const isCritical   = totalMinutes > CRITICAL_MINUTES && !isEliminated

  const accentColor = selected   ? colors.accent
    : isCritical                 ? colors.danger
    : borderColor

  const bgTint = isEliminated                           ? '#F8FAFC'
    : isAutomated                                       ? '#F0FDF4'
    : (isCritical && step.is_error_prone)               ? '#FEF2F2'
    : isCritical                                        ? '#FFF1F2'
    : step.is_bottleneck                                ? '#FEF2F2'
    : step.is_error_prone                               ? '#FFFBEB'
    : step.is_single_point_of_failure                   ? '#FFFBEB'
    : '#FFFFFF'

  const riskBoxShadow = data.riskLevel === 'spof'
    ? '0 0 0 2px rgba(239,68,68,0.55), 0 0 22px rgba(239,68,68,0.45), 0 1px 3px rgba(15,23,42,0.06)'
    : data.riskLevel === 'bottleneck'
    ? '0 0 0 2px rgba(245,158,11,0.55), 0 0 20px rgba(245,158,11,0.38), 0 1px 3px rgba(15,23,42,0.06)'
    : data.riskLevel === 'error'
    ? '0 0 0 2px rgba(234,179,8,0.55), 0 0 18px rgba(234,179,8,0.32), 0 1px 3px rgba(15,23,42,0.06)'
    : null

  // During race mode the base card stays dim (0.2); the reveal overlay provides brightness.
  // This means the right side of the node looks identical to the idle/off state.
  const effectiveOpacity =
    (isRaceIdle || isRaceActive || isRacePast) ? 0.2
    : (data.riskLevel === null && !isAutomated) ? 0.15
    : opacity

  const boxShadow = riskBoxShadow ?? (
    isCritical
    ? '0 0 0 2px rgba(239,68,68,0.30), 0 6px 24px rgba(239,68,68,0.18), 0 1px 3px rgba(15,23,42,0.06)'
    : hovered
    ? '0 2px 8px rgba(15,23,42,0.10), 0 6px 20px rgba(15,23,42,0.07)'
    : '0 1px 3px rgba(15,23,42,0.06), 0 4px 12px rgba(15,23,42,0.04)')

  const firstPerson = step.persons[0]
  const hasDetails  = step.persons.length > 0 || step.applications.length > 0 || duration != null
  const durationLabel = duration != null ? formatHours(Number(duration) / 60) : null

  const costData        = data.costData
  const totalCostAnnual = (costData?.humanCostAnnual ?? 0) + (costData?.errorCostAnnual ?? 0)
  const costStripBg     = totalCostAnnual >= 50_000 ? '#DC2626'
    : totalCostAnnual >= 20_000 ? '#EA580C'
    : totalCostAnnual >= 5_000  ? '#D97706'
    : '#CA8A04'
  const costLabel = step.is_error_prone && (costData?.errorCostAnnual ?? 0) > 0
    ? 'error' : step.is_bottleneck ? 'cuello' : ''

  const accentWidth = isEliminated ? 3
    : (isCritical || step.is_bottleneck || step.is_error_prone || step.is_single_point_of_failure) ? 6
    : 4

  // ── Sweep animation ──────────────────────────────────────────────────────────
  // Single motion value drives ALL race visuals: reveal overlay, border glow, progress bar.
  const sweepProg = useMotionValue(isRacePast ? 1 : 0)

  useEffect(() => {
    let ctrl: { stop: () => void } | null = null
    if (isRaceActive) {
      sweepProg.set(0)
      ctrl = fmAnimate(sweepProg, 1, { duration: raceStepDurationSecs, ease: 'linear' })
    } else if (isRacePast) {
      sweepProg.set(1)
    } else {
      sweepProg.set(0)
    }
    return () => { ctrl?.stop() }
  }, [isRaceActive, isRacePast, raceStepDurationSecs]) // eslint-disable-line react-hooks/exhaustive-deps

  // clip-path: right inset shrinks from 100% → 0% as sweep advances (no `round` here —
  // the div's own border-radius + overflow:hidden handles rounded corners cleanly,
  // avoiding the "pill" artefact that `round` in clip-path produces at the cut edge).
  const revealClip = useTransform(sweepProg, v => `inset(0 ${(1 - v) * 100}% 0 0)`)

  // Outer glow overlay — outside the card so border/glow aren't clipped.
  // `round` is OK here since it's a soft glow effect.
  const outerClip  = useTransform(sweepProg, v => `inset(0 ${(1 - v) * 100}% 0 0 round 15px)`)

  // Progress bar width — same source, guaranteed frame-perfect sync.
  const barWidth   = useTransform(sweepProg, v => `${v * 100}%`)

  // ── Shared inner card content ────────────────────────────────────────────────
  // Rendered twice: once in the dim base card, once in the bright reveal overlay.
  // The reveal overlay has pointer-events:none so interaction goes to the base card.
  const accentBar = (
    <div
      className="absolute left-0 top-[6px] bottom-[6px] rounded-r-full"
      style={{ background: accentColor, width: accentWidth, zIndex: 2 }}
    />
  )

  const mainContent = (
    <div className="relative z-[2] flex-1 flex flex-col justify-between pl-4 pr-3 py-2.5">
      <div className="flex flex-col gap-0.5">
        <p
          className={`text-sm font-semibold leading-snug text-ink ${isEliminated ? 'line-through text-slate-400' : ''}`}
          title={step.name}
        >
          {step.name}
        </p>
        {firstPerson && (
          <p className="text-xs text-ink-tertiary break-words">
            {firstPerson.person_name ?? firstPerson.person_role}
            {firstPerson.is_only_person && (
              <span className="bg-amber-100 text-amber-600 text-2xs font-bold px-1 py-px rounded ml-1">ÚNICO</span>
            )}
          </p>
        )}
      </div>
      {durationLabel && (
        <div className="flex items-end justify-end mt-1">
          <span className={`text-2xs font-semibold tabular-nums px-1.5 py-0.5 rounded ${isCritical ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
            {durationLabel}
          </span>
        </div>
      )}
    </div>
  )

  const costStrip = !isEliminated && !isAutomated && totalCostAnnual >= 1_000 ? (
    <div
      className="relative z-[2] flex items-center justify-between px-2.5 py-1"
      style={{ background: costStripBg, borderBottomLeftRadius: 11, borderBottomRightRadius: 11 }}
    >
      <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.75)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        {costLabel}
      </span>
      <span style={{ fontSize: 10, color: 'white', fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>
        {fmtK(totalCostAnnual)}/año
      </span>
    </div>
  ) : null

  return (
    <div
      style={{ position: 'relative', width: nodeWidth, overflow: 'visible' }}
      ref={cardRef}
      onMouseEnter={() => {
        setHovered(true)
        if (cardRef.current) setAnchorRect(cardRef.current.getBoundingClientRect())
      }}
      onMouseLeave={() => { setHovered(false); setAnchorRect(null) }}
    >
      {/* ── Status badges ─────────────────────────────────────────────────── */}
      <div className="absolute -top-3 right-1.5 flex gap-1 z-10">
        {isCritical && !step.is_bottleneck && (
          <span className="bg-red-500 text-white text-2xs font-bold px-1.5 py-0.5 rounded-full shadow-sm tracking-label">LENTO</span>
        )}
        {step.is_bottleneck && (
          <span className="bg-red-500 text-white text-2xs font-bold px-1.5 py-0.5 rounded-full shadow-sm tracking-label">CUELLO</span>
        )}
        {step.is_single_point_of_failure && !step.is_bottleneck && (
          <motion.span
            animate={{ opacity: [0.6, 1, 0.6] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="bg-orange-500 text-white text-2xs font-bold px-1.5 py-0.5 rounded-full shadow-sm tracking-label"
          >
            SPOF
          </motion.span>
        )}
        {isAutomated && !isEliminated && (
          <span className="bg-emerald-500 text-white text-2xs font-bold px-1.5 py-0.5 rounded-full shadow-sm tracking-label">AUTO</span>
        )}
        {isEliminated && (
          <span className="bg-slate-400 text-white text-2xs font-bold px-1.5 py-0.5 rounded-full shadow-sm tracking-label">ELIMINAR</span>
        )}
      </div>

      {/* ── Outer border+glow overlay ────────────────────────────────────────
          Outside the card (overflow:visible on parent) so border/glow aren't
          clipped. Sweeps from L→R via the same sweepProg motion value.        */}
      {inRaceMode && (
        <motion.div
          style={{
            clipPath: outerClip,
            position: 'absolute',
            inset: -3,
            borderRadius: 15,
            border: isRacePast
              ? '2px solid rgba(99,102,241,0.30)'
              : '3px solid rgba(99,102,241,0.65)',
            boxShadow: isRacePast
              ? 'none'
              : '0 0 0 3px rgba(99,102,241,0.18), 0 0 28px rgba(99,102,241,0.32)',
            pointerEvents: 'none',
            zIndex: 8,
          }}
        />
      )}

      {/* ── Error-prone glows (outside card, unaffected by opacity) ──────── */}
      {isRaceActive && step.is_error_prone && (
        <motion.div
          className="absolute inset-0 rounded-xl border-2 border-red-500 pointer-events-none z-10"
          animate={{ opacity: [0.3, 0.85, 0.3] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      {!isRaceActive && step.is_error_prone && !isEliminated && (
        <motion.div
          className="absolute inset-0 rounded-xl pointer-events-none z-10"
          style={{ boxShadow: '0 0 0 1.5px rgba(239,68,68,0.5), 0 0 16px rgba(239,68,68,0.20)' }}
          animate={{ opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* ── Base card — the "OFF" / dim layer ───────────────────────────────
          Stays at opacity 0.2 throughout the entire race (idle / active / past).
          The reveal overlay provides the bright "ON" appearance where revealed.
          This card handles all interactions (hover, click).                   */}
      <motion.div
        initial={{ opacity: 0, scaleX: 0.88 }}
        animate={{ opacity: effectiveOpacity, scaleX: 1 }}
        transition={{ duration: 0.25, opacity: { duration: 0.3 } }}
        style={{ minHeight: nodeHeight, background: bgTint, boxShadow, transition: 'box-shadow 0.18s ease' }}
        className="relative border border-slate-200 rounded-xl cursor-pointer flex flex-col overflow-hidden"
      >
        {accentBar}
        {mainContent}
        {costStrip}
      </motion.div>

      {/* ── Reveal overlay — the "ON" / bright layer ────────────────────────
          Absolutely positioned over the base card, clips from L→R as the race
          advances. pointer-events:none so all interaction passes to base card.
          Uses overflow:hidden + border-radius for rounded corners — NO `round`
          in clip-path, which avoids the pill-shaped artefact at the cut edge.  */}
      {inRaceMode && (
        <motion.div
          style={{
            clipPath: revealClip,
            position: 'absolute',
            inset: 0,
            background: bgTint,
            border: '1px solid #E2E8F0',
            borderRadius: 12,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 5,
            minHeight: nodeHeight,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {accentBar}
          {mainContent}
          {costStrip}

          {/* Progress bar — inside the reveal overlay so it's at full opacity
              and perfectly in sync (same sweepProg → same barWidth value).    */}
          {isRaceActive && (
            <motion.div
              style={{ width: barWidth }}
              className="absolute bottom-0 left-0 h-1 bg-indigo-400/70 rounded-full z-[3]"
            />
          )}
          {isRacePast && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-indigo-200/60 rounded-full z-[3]" />
          )}
        </motion.div>
      )}

      {/* ── Hover detail panel (portal) ─────────────────────────────────────── */}
      {hasDetails && hovered && anchorRect && createPortal(
        (() => {
          const PANEL_MAX_H = 360
          const MARGIN      = 8
          const spaceBelow  = window.innerHeight - anchorRect.bottom - MARGIN
          const spaceAbove  = anchorRect.top - MARGIN
          const flipUp      = spaceBelow < PANEL_MAX_H && spaceAbove > spaceBelow
          const panelWidth  = Math.max(anchorRect.width, 240)
          const left        = Math.min(anchorRect.left, window.innerWidth - panelWidth - 8)
          return (
            <div
              style={{
                position: 'fixed',
                ...(flipUp
                  ? { bottom: window.innerHeight - anchorRect.top + 6 }
                  : { top: anchorRect.bottom + 6 }),
                left,
                width: panelWidth,
                maxHeight: PANEL_MAX_H,
                overflowY: 'auto',
                zIndex: 99999,
                background: 'white',
                border: '1px solid #E2E8F0',
                borderRadius: 12,
                boxShadow: '0 8px 24px rgba(15,23,42,0.13), 0 2px 6px rgba(15,23,42,0.07)',
                pointerEvents: 'none',
              }}
            >
              <div className="px-3 py-2.5 space-y-2">
                {duration != null && (
                  <div className="flex items-center gap-3 pb-1.5 border-b border-border-subtle">
                    <div className="flex items-center gap-1.5">
                      <span className="label">Duración</span>
                      <span className={`text-xs font-bold tabular-nums ${isCritical ? 'text-red-600' : 'text-ink-secondary'}`}>
                        {formatHours(Number(duration) / 60)}
                      </span>
                    </div>
                    {mode === 'asis' && Number(step.wait_time_minutes ?? 0) > 0 && (
                      <span className="text-xs text-amber-500 tabular-nums">
                        + {formatHours(Number(step.wait_time_minutes) / 60)} espera
                      </span>
                    )}
                    {mode === 'asis' && waitMinutes > 0 && (
                      <span className="text-xs text-ink-tertiary tabular-nums ml-auto">
                        previa: {formatHours(waitMinutes / 60)}
                      </span>
                    )}
                  </div>
                )}
                {step.persons.length > 0 && (
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-slate-400 mb-1 font-medium">Personas</p>
                    <div className="flex flex-wrap gap-1">
                      {step.persons.map((p) => (
                        <div key={p.id} className="flex items-center gap-1 bg-blue-50 border border-blue-100 rounded-full px-2 py-0.5">
                          <div className="w-3 h-3 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                            <span className="text-white text-[6px] font-bold">
                              {(p.person_name || p.person_role || '?')[0].toUpperCase()}
                            </span>
                          </div>
                          <span className="text-2xs text-blue-700 font-medium max-w-[80px] break-words">
                            {p.person_name ?? p.person_role}
                          </span>
                          {p.is_only_person && (
                            <span className="bg-amber-100 text-amber-600 text-2xs font-bold px-1 py-px rounded">ÚNICO</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {step.applications.length > 0 && (
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-slate-400 mb-1 font-medium">Herramientas</p>
                    <div className="flex flex-wrap gap-1.5">
                      {step.applications.map((sa) => sa.application && (
                        <div key={sa.id} className="flex items-center gap-1.5 bg-surface-2 border border-border-subtle rounded-lg px-2 py-0.5">
                          <AppIcon name={sa.application.name} color={sa.application.color} size={14} iconUrl={sa.application.icon_url} />
                          <span className="text-2xs text-ink-secondary font-medium max-w-[56px] break-words">
                            {sa.application.name}
                          </span>
                          {sa.duplicate_percentage != null && sa.duplicate_percentage > 0 && (
                            <span
                              className="text-[8px] font-bold px-1 py-px rounded"
                              style={{
                                background: sa.duplicate_percentage >= 80 ? colors.danger
                                  : sa.duplicate_percentage >= 50 ? colors.warning
                                  : colors.success,
                                color: 'white',
                              }}
                            >
                              {Math.round(sa.duplicate_percentage)}%
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {(step.is_error_prone || step.is_decision_point) && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-border-subtle">
                    {step.is_error_prone && (
                      <span className="text-2xs text-red-600 bg-red-50 border border-red-100 rounded px-1.5 py-0.5">Propenso a errores</span>
                    )}
                    {step.is_decision_point && (
                      <span className="text-2xs text-blue-600 bg-blue-50 border border-blue-100 rounded px-1.5 py-0.5">Punto de decisión</span>
                    )}
                  </div>
                )}
                {costData && (costData.humanCostAnnual > 0 || costData.errorCostAnnual > 0) && (() => {
                  const total      = costData.humanCostAnnual + costData.errorCostAnnual
                  const humanPct   = total > 0 ? (costData.humanCostAnnual / total) * 100 : 0
                  const errorPct   = 100 - humanPct
                  return (
                    <div className="pt-1.5 border-t border-border-subtle">
                      <p className="text-[9px] uppercase tracking-widest text-slate-400 mb-1.5 font-medium">Coste anual</p>
                      {/* Micro-bar proporcional */}
                      <div className="flex rounded-full overflow-hidden h-2.5 mb-1.5" style={{ gap: 1 }}>
                        {costData.humanCostAnnual > 0 && (
                          <div style={{ width: `${humanPct}%`, background: '#64748B', borderRadius: '99px 0 0 99px' }} />
                        )}
                        {costData.errorCostAnnual > 0 && (
                          <div style={{ width: `${errorPct}%`, background: '#EF4444', borderRadius: costData.humanCostAnnual > 0 ? '0 99px 99px 0' : '99px' }} />
                        )}
                      </div>
                      <div className="flex justify-between">
                        {costData.humanCostAnnual > 0 && (
                          <span className="text-[9px] text-slate-500 font-semibold">Personal {fmtK(costData.humanCostAnnual)}</span>
                        )}
                        {costData.errorCostAnnual > 0 && (
                          <span className="text-[9px] text-red-500 font-bold ml-auto">Errores {fmtK(costData.errorCostAnnual)}</span>
                        )}
                      </div>
                    </div>
                  )
                })()}
              </div>
            </div>
          )
        })(),
        document.body
      )}

      {/* Handles */}
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !bg-white !border-2 !border-slate-300"
        style={{ left: -5, top: '50%' }}
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2 !h-2 !bg-white !border-2 !border-slate-300"
        style={{ right: -5, top: '50%' }}
      />
    </div>
  )
})

StepNode.displayName = 'StepNode'
