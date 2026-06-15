import { useEffect, useRef, useState, useMemo, Fragment } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { processesApi } from '@/api/apiClient'
import type { Process, ProcessFlowData, ProcessStepRich } from '@/types'
import { formatCurrency, formatHours } from '@/utils/format'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useToast } from '@/components/ui/ToastContext'

// ── Constants ──────────────────────────────────────────────────────────────

const MANUAL_ANIM_SECS = 10

// ── Domain helpers ─────────────────────────────────────────────────────────

interface LaneStep {
  id: string
  name: string
  durationMin: number
  color: string
  isSPOF?: boolean
  isBottleneck?: boolean
  isAutomated?: boolean
}

function manualStepColor(s: ProcessStepRich): string {
  if (s.is_single_point_of_failure) return '#8B5CF6'
  if (s.is_bottleneck)              return '#F97316'
  if (!s.is_manual)                 return '#10B981'
  return '#3B82F6'
}

function autoStepColor(s: ProcessStepRich): string {
  if (s.to_be_is_automated) return '#10B981'
  return '#3B82F6'
}

function buildManualLane(steps: ProcessStepRich[]): LaneStep[] {
  return [...steps]
    .sort((a, b) => (a.step_order ?? 0) - (b.step_order ?? 0))
    .map(s => ({
      id: s.id,
      name: s.name,
      durationMin: Number(s.avg_duration_minutes ?? 0) + Number(s.wait_time_minutes ?? 0),
      color: manualStepColor(s),
      isSPOF: s.is_single_point_of_failure ?? false,
      isBottleneck: s.is_bottleneck ?? false,
    }))
    .filter(s => s.durationMin > 0)
}

function buildAutoLane(steps: ProcessStepRich[]): LaneStep[] {
  return [...steps]
    .sort((a, b) => (a.step_order ?? 0) - (b.step_order ?? 0))
    .filter(s => !s.to_be_is_eliminated)
    .map(s => {
      const durationMin =
        s.to_be_duration_minutes != null ? Number(s.to_be_duration_minutes)
        : s.to_be_is_automated           ? Number(s.avg_duration_minutes ?? 0) * 0.1
        : Number(s.avg_duration_minutes ?? 0) + Number(s.wait_time_minutes ?? 0)
      return {
        id: s.id,
        name: s.name,
        durationMin,
        color: autoStepColor(s),
        isAutomated: s.to_be_is_automated ?? false,
      }
    })
    .filter(s => s.durationMin > 0)
}

function getActiveIdx(steps: LaneStep[], totalMin: number, progress: number): number {
  if (progress >= 1 || totalMin === 0) return steps.length
  let cursor = 0
  for (let i = 0; i < steps.length; i++) {
    cursor += steps[i].durationMin / totalMin
    if (progress < cursor) return i
  }
  return steps.length - 1
}

function fmtTimer(s: number): string {
  return `${Math.min(s, 9999).toFixed(1)}s`
}

// ── RaceNode + ArrowConnector (defined outside component to avoid remounts) ──

interface RaceNodeProps {
  step: LaneStep
  i: number
  activeIdx: number
  phase: 'idle' | 'running' | 'done'
  laneDone: boolean
  fillRef?: React.Ref<HTMLDivElement>
  maskRef?: React.Ref<HTMLDivElement>
}

function ArrowConnector() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="shrink-0 self-center" style={{ minWidth: 16 }}>
      <line x1="0" y1="8" x2="10" y2="8" stroke="#CBD5E1" strokeWidth="1.5" />
      <polygon points="10,4 16,8 10,12" fill="#CBD5E1" />
    </svg>
  )
}

function RaceNode({ step, i, activeIdx, phase, laneDone, fillRef, maskRef }: RaceNodeProps) {
  const stepState =
    phase === 'idle'                  ? 'idle'
    : (laneDone || phase === 'done')  ? 'done'
    : i < activeIdx                   ? 'done'
    : i === activeIdx                 ? 'active'
    : 'pending'

  const isActive = stepState === 'active'
  const isDone   = stepState === 'done'
  const isPending = stepState === 'pending' || stepState === 'idle'

  const borderColor = isDone ? '#10B981' : isPending ? '#CBD5E1' : step.color

  return (
    <div
      className="relative bg-white rounded-xl border border-slate-100 flex flex-col justify-between overflow-hidden"
      style={{
        flexGrow: Math.max(step.durationMin, 1),
        minWidth: 110,
        borderLeftWidth: 4,
        borderLeftStyle: 'solid',
        borderLeftColor: borderColor,
        transition: 'border-left-color 0.3s',
        ...(isActive ? {
          '--glow-color': step.color,
          animation: 'race-node-glow 1.2s ease-in-out infinite',
        } as React.CSSProperties : {}),
      }}
    >
      <div className="p-2.5 flex flex-col gap-1.5 h-full">
        {/* Step name */}
        <p className="text-[11px] font-semibold text-slate-800 leading-snug" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {step.name}
        </p>

        <div className="flex-1" />

        {/* Duration + badges */}
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[9px] font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
            {formatHours(step.durationMin / 60)}
          </span>
          {step.isSPOF && (
            <span className="text-[8px] font-bold bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded uppercase tracking-wide">SPOF</span>
          )}
          {step.isBottleneck && (
            <span className="text-[8px] font-bold bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded uppercase tracking-wide">Cuello</span>
          )}
          {step.isAutomated && (
            <span className="text-[8px] font-bold bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded uppercase tracking-wide">Auto</span>
          )}
        </div>
      </div>

      {/* Inner step-progress fill — advances proportionally to time within this step */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px] overflow-hidden rounded-b-xl">
        <div
          ref={fillRef}
          style={{
            height: '100%',
            width: isDone ? '100%' : '0%',
            background: isDone ? '#10B981' : step.color,
            transition: 'none',
          }}
        />
      </div>

      {/* Done checkmark */}
      {isDone && (
        <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center" style={{ zIndex: 20 }}>
          <svg width="8" height="8" viewBox="0 0 8 8">
            <polyline points="1,4 3,6 7,2" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}

      {/* Sweep-reveal mask — covers node from right, slides away as line advances.
          Positioned above content (z-10) but below checkmark (z-20).
          Controlled entirely via RAF: transform translateX(0%) = covered, translateX(100%) = revealed. */}
      <div
        ref={maskRef}
        className="absolute inset-0 pointer-events-none"
        style={{ zIndex: 10, background: 'rgba(15,23,42,0.55)' }}
      />
    </div>
  )
}

// ── RaceView — carrera embebida en ProcesoTab ──────────────────────────────

export interface RaceViewProps {
  processData: ProcessFlowData
  onReady?: (startFn: () => void) => void
}

export function RaceView({ processData, onReady }: RaceViewProps) {
  const [racePhase, setRacePhase] = useState<'idle' | 'running' | 'done'>('idle')
  const [autoDone, setAutoDone]   = useState(false)
  const [activeMS, setActiveMS]   = useState(-1)
  const [activeAS, setActiveAS]   = useState(-1)
  const [finalCost, setFinalCost] = useState(0)

  const rafRef            = useRef<number>()
  const startRef          = useRef<number | null>(null)
  const autoFinishedAtRef = useRef<number | null>(null)
  const prevMSRef         = useRef(-1)
  const prevASRef         = useRef(-1)
  const manualBarRef      = useRef<HTMLDivElement>(null)
  const autoBarRef        = useRef<HTMLDivElement>(null)
  const costRef           = useRef<HTMLSpanElement>(null)
  const manualTimerRef    = useRef<HTMLSpanElement>(null)
  const autoTimerRef      = useRef<HTMLSpanElement>(null)
  const manualFillRefs    = useRef<Array<HTMLDivElement | null>>([])
  const autoFillRefs      = useRef<Array<HTMLDivElement | null>>([])
  const manualMaskRefs    = useRef<Array<HTMLDivElement | null>>([])
  const autoMaskRefs      = useRef<Array<HTMLDivElement | null>>([])

  const manualSteps    = useMemo(() => buildManualLane(processData.steps ?? []), [processData])
  const autoSteps      = useMemo(() => buildAutoLane(processData.steps ?? []), [processData])
  const manualTotalMin = useMemo(() => manualSteps.reduce((a, s) => a + s.durationMin, 0), [manualSteps])
  const autoTotalMin   = useMemo(() => autoSteps.reduce((a, s) => a + s.durationMin, 0), [autoSteps])

  // Cumulative step end positions (0→1) — used for within-step progress and bar dividers
  const manualCumul = useMemo(() => {
    let sum = 0
    if (manualTotalMin === 0) return manualSteps.map(() => 0)
    return manualSteps.map(s => { sum += s.durationMin / manualTotalMin; return sum })
  }, [manualSteps, manualTotalMin])

  const autoCumul = useMemo(() => {
    let sum = 0
    if (autoTotalMin === 0) return autoSteps.map(() => 0)
    return autoSteps.map(s => { sum += s.durationMin / autoTotalMin; return sum })
  }, [autoSteps, autoTotalMin])

  const autoAnimSecs = manualTotalMin > 0 ? MANUAL_ANIM_SECS * (autoTotalMin / manualTotalMin) : 0
  // Rate: weekly cost spread over MANUAL_ANIM_SECS animation seconds → counter shows real money
  const costPerSec   = ((processData.total_annual_cost ?? 0) / 52) / MANUAL_ANIM_SECS
  const hasToBe      = autoTotalMin > 0 && autoTotalMin < manualTotalMin
  const savingsPct   = manualTotalMin > 0 ? Math.round((1 - autoTotalMin / manualTotalMin) * 100) : 0

  function resetRace() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    startRef.current          = null
    autoFinishedAtRef.current = null
    prevMSRef.current         = -1
    prevASRef.current         = -1
    setRacePhase('idle')
    setAutoDone(false)
    setActiveMS(-1)
    setActiveAS(-1)
    setFinalCost(0)
    if (manualBarRef.current)   manualBarRef.current.style.width   = '0%'
    if (autoBarRef.current)     autoBarRef.current.style.width     = '0%'
    if (manualTimerRef.current) manualTimerRef.current.textContent = '0.0s'
    if (autoTimerRef.current)   autoTimerRef.current.textContent   = '0.0s'
    if (costRef.current)        costRef.current.textContent        = formatCurrency(0, 2)
    manualFillRefs.current.forEach(r => { if (r) r.style.width = '0%' })
    autoFillRefs.current.forEach(r =>   { if (r) r.style.width = '0%' })
    manualMaskRefs.current.forEach(r => { if (r) r.style.removeProperty('--wipe-pct') })
    autoMaskRefs.current.forEach(r =>   { if (r) r.style.removeProperty('--wipe-pct') })
  }

  // Cleanup RAF on unmount
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  // Reset when process changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { resetRace() }, [processData.id])

  // Expose startRace to parent (War Room presentation mode)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onReady?.(() => startRace()) }, [onReady])

  function startRace() {
    const ms = manualSteps, as_ = autoSteps
    const mm = manualTotalMin, am = autoTotalMin
    const aas = autoAnimSecs, cps = costPerSec
    const mCumul = manualCumul, aCumul = autoCumul

    resetRace()
    setRacePhase('running')

    function tick(now: number) {
      if (!startRef.current) startRef.current = now
      const elapsed = (now - startRef.current) / 1000
      const mp = Math.min(elapsed / MANUAL_ANIM_SECS, 1)
      const ap = Math.min(elapsed / aas, 1)

      if (manualBarRef.current)   manualBarRef.current.style.width   = `${mp * 100}%`
      if (autoBarRef.current)     autoBarRef.current.style.width     = `${ap * 100}%`
      if (manualTimerRef.current) manualTimerRef.current.textContent = fmtTimer(elapsed)
      if (autoTimerRef.current)   autoTimerRef.current.textContent   = fmtTimer(Math.min(elapsed, aas))

      const newMS = getActiveIdx(ms, mm, mp)
      if (newMS !== prevMSRef.current) { prevMSRef.current = newMS; setActiveMS(newMS) }
      const newAS = getActiveIdx(as_, am, ap)
      if (newAS !== prevASRef.current) { prevASRef.current = newAS; setActiveAS(newAS) }

      // Within-step progress: fill bar + sweep-reveal mask
      if (newMS >= 0 && newMS < ms.length) {
        const stepStart = newMS > 0 ? mCumul[newMS - 1] : 0
        const stepWidth = mCumul[newMS] - stepStart
        const within = stepWidth > 0 ? (mp - stepStart) / stepWidth : 1
        const fillRef = manualFillRefs.current[newMS]
        if (fillRef) fillRef.style.width = `${Math.min(within * 100, 100)}%`
        const maskRef = manualMaskRefs.current[newMS]
        if (maskRef) maskRef.style.setProperty('--wipe-pct', `${Math.min(within * 100, 100)}%`)
      }
      if (newAS >= 0 && newAS < as_.length) {
        const stepStart = newAS > 0 ? aCumul[newAS - 1] : 0
        const stepWidth = aCumul[newAS] - stepStart
        const within = stepWidth > 0 ? (ap - stepStart) / stepWidth : 1
        const fillRef = autoFillRefs.current[newAS]
        if (fillRef) fillRef.style.width = `${Math.min(within * 100, 100)}%`
        const maskRef = autoMaskRefs.current[newAS]
        if (maskRef) maskRef.style.setProperty('--wipe-pct', `${Math.min(within * 100, 100)}%`)
      }

      if (ap >= 1 && autoFinishedAtRef.current === null) {
        autoFinishedAtRef.current = elapsed
        autoMaskRefs.current.forEach(r => { if (r) r.style.setProperty('--wipe-pct', '100%') })
        setAutoDone(true)
      }

      if (autoFinishedAtRef.current !== null && costRef.current) {
        costRef.current.textContent = formatCurrency((elapsed - autoFinishedAtRef.current) * cps, 2)
      }

      if (mp < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        manualMaskRefs.current.forEach(r => { if (r) r.style.setProperty('--wipe-pct', '100%') })
        if (autoFinishedAtRef.current !== null) {
          setFinalCost((MANUAL_ANIM_SECS - autoFinishedAtRef.current) * cps)
        }
        setRacePhase('done')
      }
    }

    rafRef.current = requestAnimationFrame(tick)
  }

  return (
    <div className="px-6 py-4 space-y-3">
      <style>{`
        @keyframes race-node-glow {
          0%, 100% { box-shadow: 0 0 0 2px var(--glow-color, #3B82F6); }
          50%       { box-shadow: 0 0 0 6px var(--glow-color, #3B82F6); }
        }
        .race-mask {
          background: linear-gradient(
            to right,
            transparent var(--wipe-pct, 0%),
            rgba(15, 23, 42, 0.55) calc(var(--wipe-pct, 0%) + 8%)
          );
        }
      `}</style>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

        {/* ── Metrics + controls header ────────────────────────────── */}
        <div className="px-6 pt-3 pb-3 border-b border-slate-50">
          <div className="flex flex-wrap items-center gap-4">

            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">Manual (estado actual)</p>
              <p className="text-xl font-bold text-slate-700 tabular-nums">{formatHours(manualTotalMin / 60)}</p>
            </div>

            <span className="text-slate-300 text-lg font-light">→</span>

            <div>
              <p className="text-[10px] uppercase tracking-wider text-emerald-500 font-semibold mb-0.5">Automático (objetivo)</p>
              <p className="text-xl font-bold text-emerald-600 tabular-nums">
                {hasToBe ? formatHours(autoTotalMin / 60) : <span className="text-slate-300 text-base font-normal">Sin datos del estado objetivo</span>}
              </p>
            </div>

            {hasToBe && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-100 rounded-full">
                <span className="text-emerald-700 font-bold text-sm">↓{savingsPct}%</span>
                <span className="text-emerald-500 text-xs">más rápido</span>
              </div>
            )}

            {processData.total_annual_cost != null && (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-red-400 font-semibold mb-0.5">Coste anual proceso</p>
                <p className="text-sm font-bold text-red-500">{formatCurrency(processData.total_annual_cost)}</p>
              </div>
            )}

            <div className="ml-auto flex items-center gap-2">
              {racePhase !== 'idle' && (
                <button
                  onClick={resetRace}
                  className="px-3 py-2 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 transition-colors"
                >
                  ↺ Resetear
                </button>
              )}

              {racePhase === 'idle' && (
                <button
                  onClick={startRace}
                  disabled={!hasToBe}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all ${
                    hasToBe
                      ? 'bg-[#1E3A5F] text-white hover:bg-[#2a4d7a] active:scale-95'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  ▶ Iniciar carrera
                </button>
              )}

              {racePhase === 'running' && (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 text-slate-500 text-sm font-semibold">
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse inline-block" />
                  En carrera...
                </div>
              )}

              {racePhase === 'done' && (
                <button
                  onClick={startRace}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors active:scale-95"
                >
                  ▶ Repetir
                </button>
              )}
            </div>
          </div>

          {!hasToBe && (
            <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-100 px-3 py-2 rounded-lg">
              Este proceso no tiene tiempos objetivo configurados. Añade duraciones automatizadas en el editor de procesos para lanzar la carrera.
            </div>
          )}
        </div>

        {/* ── Race lanes ──────────────────────────────────────────── */}
        <div className="px-6 py-3 space-y-3">

          {/* MANUAL lane */}
          <div>
            <div className="flex items-center gap-3 mb-1.5">
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 bg-red-500 rounded-full"
                  style={{ animation: racePhase === 'running' ? 'pulse 1s infinite' : 'none' }}
                />
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Manual</span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums font-mono">
                <span ref={manualTimerRef}>0.0s</span>
              </span>
              {racePhase === 'done' && (
                <span className="ml-auto text-[11px] font-semibold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full">
                  {formatHours(manualTotalMin / 60)}
                </span>
              )}
            </div>

            <div className="flex items-stretch gap-1.5 mb-2 overflow-x-auto" style={{ height: 120 }}>
              {manualSteps.map((step, i) => (
                <Fragment key={step.id}>
                  {i > 0 && <ArrowConnector />}
                  <RaceNode
                    step={step} i={i} activeIdx={activeMS} phase={racePhase} laneDone={racePhase === 'done'}
                    fillRef={el => { manualFillRefs.current[i] = el }}
                    maskRef={el => { manualMaskRefs.current[i] = el }}
                  />
                </Fragment>
              ))}
            </div>

            <div className="relative h-1.5 bg-slate-100 rounded-full overflow-hidden">
              {manualCumul.slice(0, -1).map((pos, i) => (
                <div key={i} className="absolute inset-y-0 w-px bg-white/70 z-10" style={{ left: `${pos * 100}%` }} />
              ))}
              <div ref={manualBarRef} className="h-full bg-[#3B82F6]" style={{ width: '0%', transition: 'none' }} />
            </div>
          </div>

          {/* VS divider */}
          <div className="relative flex items-center">
            <div className="flex-1 h-px bg-slate-100" />
            <div className="mx-4 flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 border border-slate-200 shadow-sm">
              <span className="text-[10px] font-black text-slate-400">VS</span>
            </div>
            <div className="flex-1 h-px bg-slate-100" />
          </div>

          {/* AUTOMÁTICO lane */}
          <div>
            <div className="flex items-center gap-3 mb-1.5">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
                <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Automático</span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums font-mono">
                <span ref={autoTimerRef}>0.0s</span>
              </span>
              <AnimatePresence>
                {autoDone && (
                  <motion.div
                    initial={{ opacity: 0, x: -8, scale: 0.9 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    className="ml-auto flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-100"
                  >
                    ¡Completado! — {formatHours(autoTotalMin / 60)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-stretch gap-1.5 mb-2 overflow-x-auto" style={{ height: 120 }}>
              {autoSteps.map((step, i) => (
                <Fragment key={step.id}>
                  {i > 0 && <ArrowConnector />}
                  <RaceNode
                    step={step} i={i} activeIdx={activeAS} phase={racePhase} laneDone={autoDone}
                    fillRef={el => { autoFillRefs.current[i] = el }}
                    maskRef={el => { autoMaskRefs.current[i] = el }}
                  />
                </Fragment>
              ))}
            </div>

            <div className="relative h-1.5 bg-slate-100 rounded-full overflow-hidden">
              {autoCumul.slice(0, -1).map((pos, i) => (
                <div key={i} className="absolute inset-y-0 w-px bg-white/70 z-10" style={{ left: `${pos * 100}%` }} />
              ))}
              <div ref={autoBarRef} className="h-full bg-emerald-500" style={{ width: '0%', transition: 'none' }} />
            </div>
          </div>

          {/* ── Cost counter ──────────────────────────────────────── */}
          <AnimatePresence>
            {(autoDone || racePhase === 'done') && processData.total_annual_cost != null && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                className="px-4 py-3 bg-red-50 border border-red-100 rounded-xl flex items-center gap-4"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] uppercase tracking-wider font-bold text-red-400 mb-0.5">
                    Dinero perdido mientras el manual sigue corriendo
                  </p>
                  <p className="text-3xl font-bold text-red-600 tabular-nums leading-none">
                    <span ref={costRef}>{formatCurrency(0, 2)}</span>
                  </p>
                  {racePhase === 'done' && (
                    <p className="text-xs text-red-400 mt-1">
                      Total: <strong>{formatCurrency(finalCost, 2)}</strong>
                      {' · '}coste anual manual: <strong>{formatCurrency(processData.total_annual_cost)}</strong>
                    </p>
                  )}
                </div>
                <div className="flex-shrink-0 text-right bg-red-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-red-400 font-semibold">Ventaja</p>
                  <p className="text-2xl font-bold text-red-600 tabular-nums">{savingsPct}%</p>
                  <p className="text-[10px] text-red-400">más rápido</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 px-6 py-3 border-t border-slate-50 flex-wrap">
          {[
            { color: '#3B82F6', label: 'Manual' },
            { color: '#10B981', label: 'Automatizado' },
            { color: '#F97316', label: 'Cuello de botella' },
            { color: '#8B5CF6', label: 'SPOF' },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <div style={{ width: 14, height: 14, borderRadius: 3, background: 'white', border: '1px solid #E2E8F0', borderLeft: `3px solid ${color}` }} />
              <span className="text-[10px] text-slate-500">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── CarreraTab ─────────────────────────────────────────────────────────────

interface CarreraTabProps {
  diagnosticId: string
  processes: Process[]
}

export function CarreraTab({ processes }: CarreraTabProps) {
  const [allData, setAllData]       = useState<ProcessFlowData[]>([])
  const [loading, setLoading]       = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [racePhase, setRacePhase]   = useState<'idle' | 'running' | 'done'>('idle')
  const [autoDone, setAutoDone]     = useState(false)
  const [activeMS, setActiveMS]     = useState(-1)
  const [activeAS, setActiveAS]     = useState(-1)
  const [finalCost, setFinalCost]   = useState(0)
  const { toast }                   = useToast()

  // Refs for hot-path animation
  const rafRef            = useRef<number>()
  const startRef          = useRef<number | null>(null)
  const autoFinishedAtRef = useRef<number | null>(null)
  const prevMSRef         = useRef(-1)
  const prevASRef         = useRef(-1)
  const manualBarRef      = useRef<HTMLDivElement>(null)
  const autoBarRef        = useRef<HTMLDivElement>(null)
  const costRef           = useRef<HTMLSpanElement>(null)
  const manualTimerRef    = useRef<HTMLSpanElement>(null)
  const autoTimerRef      = useRef<HTMLSpanElement>(null)
  const manualMaskRefs    = useRef<Array<HTMLDivElement | null>>([])
  const autoMaskRefs      = useRef<Array<HTMLDivElement | null>>([])

  useEffect(() => {
    if (!processes.length) { setLoading(false); return }
    Promise.all(processes.map(p => processesApi.getFull(p.id).then(r => r.data)))
      .then(results => {
        setAllData(results)
        const first = results.find(r => r.is_priority) ?? results[0]
        setSelectedId(first?.id ?? null)
        setLoading(false)
      })
      .catch(() => {
        setLoading(false)
        toast('Error al cargar La Carrera. Recarga la página.', 'error')
      })
  }, [processes])

  // Cleanup RAF on unmount
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  const selected      = useMemo(() => allData.find(d => d.id === selectedId) ?? null, [allData, selectedId])
  const manualSteps   = useMemo(() => selected ? buildManualLane(selected.steps ?? []) : [], [selected])
  const autoSteps     = useMemo(() => selected ? buildAutoLane(selected.steps ?? []) : [], [selected])
  const manualTotalMin = useMemo(() => manualSteps.reduce((a, s) => a + s.durationMin, 0), [manualSteps])
  const autoTotalMin   = useMemo(() => autoSteps.reduce((a, s) => a + s.durationMin, 0), [autoSteps])

  const autoAnimSecs = manualTotalMin > 0 ? MANUAL_ANIM_SECS * (autoTotalMin / manualTotalMin) : 0
  // Rate: weekly cost spread over MANUAL_ANIM_SECS animation seconds → counter shows real money
  const costPerSec   = ((selected?.total_annual_cost ?? 0) / 52) / MANUAL_ANIM_SECS
  const hasToBe      = autoTotalMin > 0 && autoTotalMin < manualTotalMin
  const savingsPct   = manualTotalMin > 0 ? Math.round((1 - autoTotalMin / manualTotalMin) * 100) : 0

  function resetRace() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    startRef.current          = null
    autoFinishedAtRef.current = null
    prevMSRef.current         = -1
    prevASRef.current         = -1
    setRacePhase('idle')
    setAutoDone(false)
    setActiveMS(-1)
    setActiveAS(-1)
    setFinalCost(0)
    if (manualBarRef.current)  manualBarRef.current.style.width  = '0%'
    if (autoBarRef.current)    autoBarRef.current.style.width    = '0%'
    if (manualTimerRef.current) manualTimerRef.current.textContent = '0.0s'
    if (autoTimerRef.current)   autoTimerRef.current.textContent   = '0.0s'
    if (costRef.current)        costRef.current.textContent        = formatCurrency(0, 2)
    const DARK = 'rgba(15,23,42,0.55)'
    manualMaskRefs.current.forEach(r => { if (r) r.style.background = DARK })
    autoMaskRefs.current.forEach(r =>   { if (r) r.style.background = DARK })
  }

  function startRace() {
    const ms = manualSteps, as_ = autoSteps
    const mm = manualTotalMin, am = autoTotalMin
    const aas = autoAnimSecs, cps = costPerSec
    const DARK = 'rgba(15,23,42,0.55)'

    // Cumulative step positions (0→1) for within-step progress
    let mSum = 0
    const mCumul = ms.map(s => { mSum += s.durationMin / (mm || 1); return mSum })
    let aSum = 0
    const aCumul = as_.map(s => { aSum += s.durationMin / (am || 1); return aSum })

    resetRace()
    setRacePhase('running')

    function tick(now: number) {
      if (!startRef.current) startRef.current = now
      const elapsed = (now - startRef.current) / 1000
      const mp = Math.min(elapsed / MANUAL_ANIM_SECS, 1)
      const ap = Math.min(elapsed / aas, 1)

      // Direct DOM updates (no re-render)
      if (manualBarRef.current)   manualBarRef.current.style.width   = `${mp * 100}%`
      if (autoBarRef.current)     autoBarRef.current.style.width     = `${ap * 100}%`
      if (manualTimerRef.current) manualTimerRef.current.textContent = fmtTimer(elapsed)
      if (autoTimerRef.current)   autoTimerRef.current.textContent   = fmtTimer(Math.min(elapsed, aas))

      // Step transitions — setState only when step changes
      const newMS = getActiveIdx(ms, mm, mp)
      if (newMS !== prevMSRef.current) { prevMSRef.current = newMS; setActiveMS(newMS) }
      const newAS = getActiveIdx(as_, am, ap)
      if (newAS !== prevASRef.current) { prevASRef.current = newAS; setActiveAS(newAS) }

      // Sweep-reveal: gradient wipe on active node mask (direct inline style — React never touches this)
      if (newMS >= 0 && newMS < ms.length) {
        const stepStart = newMS > 0 ? mCumul[newMS - 1] : 0
        const stepWidth = mCumul[newMS] - stepStart
        const pct = Math.min(stepWidth > 0 ? ((mp - stepStart) / stepWidth) * 100 : 100, 100)
        const mask = manualMaskRefs.current[newMS]
        console.log('[WIPE]', { newMS, pct: pct.toFixed(1), mask: !!mask, refsLen: manualMaskRefs.current.length })
        if (mask) mask.style.background = `linear-gradient(to right, transparent ${pct}%, ${DARK} ${Math.min(pct + 10, 100)}%)`
      }
      if (newAS >= 0 && newAS < as_.length) {
        const stepStart = newAS > 0 ? aCumul[newAS - 1] : 0
        const stepWidth = aCumul[newAS] - stepStart
        const pct = Math.min(stepWidth > 0 ? ((ap - stepStart) / stepWidth) * 100 : 100, 100)
        const mask = autoMaskRefs.current[newAS]
        if (mask) mask.style.background = `linear-gradient(to right, transparent ${pct}%, ${DARK} ${Math.min(pct + 10, 100)}%)`
      }

      // Auto lane finished
      if (ap >= 1 && autoFinishedAtRef.current === null) {
        autoFinishedAtRef.current = elapsed
        autoMaskRefs.current.forEach(r => { if (r) r.style.background = 'transparent' })
        setAutoDone(true)
      }

      // Cost counter (direct DOM)
      if (autoFinishedAtRef.current !== null && costRef.current) {
        costRef.current.textContent = formatCurrency((elapsed - autoFinishedAtRef.current) * cps, 2)
      }

      if (mp < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        manualMaskRefs.current.forEach(r => { if (r) r.style.background = 'transparent' })
        if (autoFinishedAtRef.current !== null) {
          setFinalCost((MANUAL_ANIM_SECS - autoFinishedAtRef.current) * cps)
        }
        setRacePhase('done')
      }
    }

    rafRef.current = requestAnimationFrame(tick)
  }

  // ── Loading / empty ────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-sm">Calculando tiempos...</p>
        </div>
      </div>
    )
  }

  if (!allData.length) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <p>No hay procesos para comparar.</p>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-6 py-4 space-y-3">

      {/* CSS animations */}
      <style>{`
        @keyframes race-node-glow {
          0%, 100% { box-shadow: 0 0 0 2px var(--glow-color, #3B82F6); }
          50%       { box-shadow: 0 0 0 6px var(--glow-color, #3B82F6); }
        }
        .race-mask {
          background: linear-gradient(
            to right,
            transparent var(--wipe-pct, 0%),
            rgba(15, 23, 42, 0.55) calc(var(--wipe-pct, 0%) + 8%)
          );
        }
      `}</style>

      <SectionHeader
        title="La Carrera"
        subtitle="Proceso manual vs automatizado — simulación de tiempo real paso a paso"
        className="mb-0"
      />

      {/* Process selector */}
      {allData.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {allData.map(pd => (
            <button
              key={pd.id}
              onClick={() => { setSelectedId(pd.id); resetRace() }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                selectedId === pd.id
                  ? 'bg-[#1E3A5F] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {pd.name}{pd.is_priority ? ' ★' : ''}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

          {/* ── Metrics + controls header ────────────────────────────── */}
          <div className="px-6 pt-3 pb-3 border-b border-slate-50">
            <div className="flex flex-wrap items-center gap-4">

              {/* Manual time */}
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">Manual (estado actual)</p>
                <p className="text-xl font-bold text-slate-700 tabular-nums">{formatHours(manualTotalMin / 60)}</p>
              </div>

              <span className="text-slate-300 text-lg font-light">→</span>

              {/* Auto time */}
              <div>
                <p className="text-[10px] uppercase tracking-wider text-emerald-500 font-semibold mb-0.5">Automático (objetivo)</p>
                <p className="text-xl font-bold text-emerald-600 tabular-nums">
                  {hasToBe ? formatHours(autoTotalMin / 60) : <span className="text-slate-300 text-base font-normal">Sin datos del estado objetivo</span>}
                </p>
              </div>

              {hasToBe && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-100 rounded-full">
                  <span className="text-emerald-700 font-bold text-sm">↓{savingsPct}%</span>
                  <span className="text-emerald-500 text-xs">más rápido</span>
                </div>
              )}

              {selected.total_annual_cost != null && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-red-400 font-semibold mb-0.5">Coste anual proceso</p>
                  <p className="text-sm font-bold text-red-500">{formatCurrency(selected.total_annual_cost)}</p>
                </div>
              )}

              {/* Buttons */}
              <div className="ml-auto flex items-center gap-2">
                {racePhase !== 'idle' && (
                  <button
                    onClick={resetRace}
                    className="px-3 py-2 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 transition-colors"
                  >
                    ↺ Resetear
                  </button>
                )}

                {racePhase === 'idle' && (
                  <button
                    onClick={startRace}
                    disabled={!hasToBe}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all ${
                      hasToBe
                        ? 'bg-[#1E3A5F] text-white hover:bg-[#2a4d7a] active:scale-95'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    ▶ Iniciar carrera
                  </button>
                )}

                {racePhase === 'running' && (
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 text-slate-500 text-sm font-semibold">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse inline-block" />
                    En carrera...
                  </div>
                )}

                {racePhase === 'done' && (
                  <button
                    onClick={startRace}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors active:scale-95"
                  >
                    ▶ Repetir
                  </button>
                )}
              </div>
            </div>

            {!hasToBe && (
              <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-100 px-3 py-2 rounded-lg">
                Este proceso no tiene tiempos objetivo configurados. Añade duraciones automatizadas en el editor de procesos para lanzar la carrera.
              </div>
            )}
          </div>

          {/* ── Race lanes ──────────────────────────────────────────── */}
          <div className="px-6 py-3 space-y-3">

            {/* MANUAL lane */}
            <div>
              <div className="flex items-center gap-3 mb-1.5">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 bg-red-500 rounded-full"
                    style={{ animation: racePhase === 'running' ? 'pulse 1s infinite' : 'none' }}
                  />
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Manual</span>
                </div>
                <span className="text-xs text-slate-400 tabular-nums font-mono">
                  <span ref={manualTimerRef}>0.0s</span>
                </span>
                {racePhase === 'done' && (
                  <span className="ml-auto text-[11px] font-semibold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full">
                    {formatHours(manualTotalMin / 60)}
                  </span>
                )}
              </div>

              {/* Step nodes */}
              <div className="flex items-stretch gap-1.5 mb-2 overflow-x-auto" style={{ height: 120 }}>
                {manualSteps.map((step, i) => (
                  <Fragment key={step.id}>
                    {i > 0 && <ArrowConnector />}
                    <RaceNode
                      step={step}
                      i={i}
                      activeIdx={activeMS}
                      phase={racePhase}
                      laneDone={racePhase === 'done'}
                      maskRef={el => { manualMaskRefs.current[i] = el }}
                    />
                  </Fragment>
                ))}
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  ref={manualBarRef}
                  className="h-full rounded-full bg-[#3B82F6]"
                  style={{ width: '0%', transition: 'none' }}
                />
              </div>
            </div>

            {/* VS divider */}
            <div className="relative flex items-center">
              <div className="flex-1 h-px bg-slate-100" />
              <div className="mx-4 flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 border border-slate-200 shadow-sm">
                <span className="text-[10px] font-black text-slate-400">VS</span>
              </div>
              <div className="flex-1 h-px bg-slate-100" />
            </div>

            {/* AUTOMÁTICO lane */}
            <div>
              <div className="flex items-center gap-3 mb-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
                  <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Automático</span>
                </div>
                <span className="text-xs text-slate-400 tabular-nums font-mono">
                  <span ref={autoTimerRef}>0.0s</span>
                </span>
                <AnimatePresence>
                  {autoDone && (
                    <motion.div
                      initial={{ opacity: 0, x: -8, scale: 0.9 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      className="ml-auto flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-100"
                    >
                      ¡Completado! — {formatHours(autoTotalMin / 60)}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Step nodes */}
              <div className="flex items-stretch gap-1.5 mb-2 overflow-x-auto" style={{ height: 120 }}>
                {autoSteps.map((step, i) => (
                  <Fragment key={step.id}>
                    {i > 0 && <ArrowConnector />}
                    <RaceNode
                      step={step}
                      i={i}
                      activeIdx={activeAS}
                      phase={racePhase}
                      laneDone={autoDone}
                      maskRef={el => { autoMaskRefs.current[i] = el }}
                    />
                  </Fragment>
                ))}
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  ref={autoBarRef}
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: '0%', transition: 'none' }}
                />
              </div>
            </div>

            {/* ── Cost counter ──────────────────────────────────────── */}
            <AnimatePresence>
              {(autoDone || racePhase === 'done') && selected.total_annual_cost != null && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                  className="px-4 py-3 bg-red-50 border border-red-100 rounded-xl flex items-center gap-4"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-red-400 mb-0.5">
                      Dinero perdido mientras el manual sigue corriendo
                    </p>
                    <p className="text-3xl font-bold text-red-600 tabular-nums leading-none">
                      <span ref={costRef}>{formatCurrency(0, 2)}</span>
                    </p>
                    {racePhase === 'done' && (
                      <p className="text-xs text-red-400 mt-1">
                        Total: <strong>{formatCurrency(finalCost, 2)}</strong>
                        {' · '}coste anual manual: <strong>{formatCurrency(selected.total_annual_cost)}</strong>
                      </p>
                    )}
                  </div>
                  <div className="flex-shrink-0 text-right bg-red-100 rounded-lg px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-red-400 font-semibold">Ventaja</p>
                    <p className="text-2xl font-bold text-red-600 tabular-nums">{savingsPct}%</p>
                    <p className="text-[10px] text-red-400">más rápido</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 px-6 py-3 border-t border-slate-50 flex-wrap">
            {[
              { color: '#3B82F6', label: 'Manual' },
              { color: '#10B981', label: 'Automatizado' },
              { color: '#F97316', label: 'Cuello de botella' },
              { color: '#8B5CF6', label: 'SPOF' },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div style={{ width: 14, height: 14, borderRadius: 3, background: 'white', border: '1px solid #E2E8F0', borderLeft: `3px solid ${color}` }} />
                <span className="text-[10px] text-slate-500">{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  )
}
