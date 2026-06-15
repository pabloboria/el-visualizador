import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ProcessFlow } from '@/components/flow/ProcessFlow'
import type { ProcessFlowData } from '@/types'
import { formatCurrency } from '@/utils/format'

// ── Race helpers ─────────────────────────────────────────────────────────────
function buildCumul(durations: number[]): number[] {
  const total = durations.reduce((a, b) => a + b, 0) || 1
  const cumul: number[] = []
  let acc = 0
  for (const d of durations) { acc += d / total; cumul.push(acc) }
  return cumul
}

function getActiveIdx(cumul: number[], progress: number): number {
  if (progress >= 1) return cumul.length
  const idx = cumul.findIndex(c => progress < c)
  return idx === -1 ? cumul.length - 1 : idx
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface ProcessAnalysisModalProps {
  processData: ProcessFlowData
  onClose: () => void
}

// ── Component ─────────────────────────────────────────────────────────────────
export function ProcessAnalysisModal({ processData, onClose }: ProcessAnalysisModalProps) {
  // Race state
  const [raceRunning, setRaceRunning]   = useState(false)
  const [raceDone, setRaceDone]         = useState(false)
  const [tobeDone, setTobeDone]         = useState(false)
  const [asisActiveId, setAsisActiveId] = useState<string | null>(null)
  const [tobeActiveId, setTobeActiveId] = useState<string | null>(null)

  const [asisCompletedIds, setAsisCompletedIds] = useState<string[]>([])
  const [tobeCompletedIds, setTobeCompletedIds] = useState<string[]>([])
  const [asisStepDurSecs,  setAsisStepDurSecs]  = useState<number>(2)
  const [tobeStepDurSecs,  setTobeStepDurSecs]  = useState<number>(2)

  // Refs (updated in RAF — no re-renders)
  const raceRaf           = useRef<number | null>(null)
  const tobeFinishedAtRef = useRef<number>(0)
  const costPerAnimSecRef = useRef<number>(0)
  const tobeDoneRef       = useRef<boolean>(false)
  const autoSecsRef       = useRef<number>(0)
  const prevAsisIdxRef    = useRef<number>(-1)
  const prevTobeIdxRef    = useRef<number>(-1)
  const asisStepDursRef   = useRef<Map<string, number>>(new Map())
  const tobeStepDursRef   = useRef<Map<string, number>>(new Map())

  // DOM refs (60fps direct update)
  const asisTimerRef   = useRef<HTMLSpanElement>(null)
  const tobeTimerRef   = useRef<HTMLSpanElement>(null)
  const costDisplayRef = useRef<HTMLSpanElement>(null)

  // Escape key + RAF cleanup
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => {
      window.removeEventListener('keydown', handler)
      if (raceRaf.current) cancelAnimationFrame(raceRaf.current)
    }
  }, [onClose])

  function doResetRace() {
    if (raceRaf.current) cancelAnimationFrame(raceRaf.current)
    setRaceRunning(false)
    setRaceDone(false)
    setTobeDone(false)
    setAsisActiveId(null)
    setTobeActiveId(null)
    setAsisCompletedIds([])
    setTobeCompletedIds([])
    setAsisStepDurSecs(2)
    setTobeStepDurSecs(2)
    tobeDoneRef.current       = false
    tobeFinishedAtRef.current = 0
    autoSecsRef.current       = 0
    prevAsisIdxRef.current    = -1
    prevTobeIdxRef.current    = -1
    asisStepDursRef.current   = new Map()
    tobeStepDursRef.current   = new Map()
    if (asisTimerRef.current)   asisTimerRef.current.textContent   = ''
    if (tobeTimerRef.current)   tobeTimerRef.current.textContent   = ''
    if (costDisplayRef.current) costDisplayRef.current.textContent = ''
  }

  function startRace() {
    doResetRace()
    setRaceRunning(true)

    const manualSteps = [...processData.steps].sort((a, b) => a.step_order - b.step_order)
    const manualDurs  = manualSteps.map(s =>
      Number(s.avg_duration_minutes ?? 30) + Number(s.wait_time_minutes ?? 0)
    )
    const manualTotal = manualDurs.reduce((a, b) => a + b, 0) || 1
    const mCumul      = buildCumul(manualDurs)

    const autoSteps = [...processData.steps]
      .filter(s => !s.to_be_is_eliminated)
      .sort((a, b) => a.step_order - b.step_order)
    const autoDurs  = autoSteps.map(s =>
      s.to_be_is_automated
        ? Number(s.avg_duration_minutes ?? 30) * 0.1
        : Number(s.to_be_duration_minutes ?? s.avg_duration_minutes ?? 30)
    )
    const autoTotal = autoDurs.reduce((a, b) => a + b, 0) || 1
    const aCumul    = buildCumul(autoDurs)

    const RACE_SECS = 10
    const autoSecs  = RACE_SECS * (autoTotal / manualTotal)
    autoSecsRef.current = autoSecs

    asisStepDursRef.current = new Map(
      manualSteps.map((s, i) => [s.id, (manualDurs[i] / manualTotal) * RACE_SECS])
    )
    tobeStepDursRef.current = new Map(
      autoSteps.map((s, i) => [s.id, (autoDurs[i] / autoTotal) * autoSecs])
    )

    const annualCost     = Number(processData.total_annual_cost ?? 0)
    const hoursPerWeek   = Number(processData.total_hours_week ?? 1)
    const costPerRealMin = annualCost / (52 * (hoursPerWeek || 1) * 60)
    costPerAnimSecRef.current = costPerRealMin * (manualTotal / RACE_SECS)

    tobeDoneRef.current       = false
    tobeFinishedAtRef.current = 0

    const startTime = performance.now()

    function tick() {
      const elapsed = (performance.now() - startTime) / 1000
      const mProg   = Math.min(elapsed / RACE_SECS, 1)
      const aProg   = Math.min(elapsed / autoSecs, 1)

      if (asisTimerRef.current)
        asisTimerRef.current.textContent = elapsed.toFixed(1) + 's'
      if (tobeTimerRef.current && !tobeDoneRef.current)
        tobeTimerRef.current.textContent = elapsed.toFixed(1) + 's'

      if (aProg >= 1 && !tobeDoneRef.current) {
        tobeDoneRef.current       = true
        tobeFinishedAtRef.current = elapsed
        setTobeDone(true)
      }

      if (tobeDoneRef.current && costDisplayRef.current && mProg < 1) {
        const wastedSecs = elapsed - tobeFinishedAtRef.current
        costDisplayRef.current.textContent = formatCurrency(wastedSecs * costPerAnimSecRef.current)
      }

      const mIdx = getActiveIdx(mCumul, mProg)
      const aIdx = getActiveIdx(aCumul, aProg)

      if (mIdx !== prevAsisIdxRef.current) {
        const prevIdx = prevAsisIdxRef.current
        if (prevIdx >= 0 && manualSteps[prevIdx]) {
          const completedId = manualSteps[prevIdx].id
          setAsisCompletedIds(ids => [...ids, completedId])
        }
        const nextStep = manualSteps[mIdx]
        if (nextStep) setAsisStepDurSecs(asisStepDursRef.current.get(nextStep.id) ?? 2)
        prevAsisIdxRef.current = mIdx
      }

      if (aIdx !== prevTobeIdxRef.current) {
        const prevIdx = prevTobeIdxRef.current
        if (prevIdx >= 0 && autoSteps[prevIdx]) {
          const completedId = autoSteps[prevIdx].id
          setTobeCompletedIds(ids => [...ids, completedId])
        }
        const nextAutoStep = autoSteps[aIdx]
        if (nextAutoStep) setTobeStepDurSecs(tobeStepDursRef.current.get(nextAutoStep.id) ?? 2)
        prevTobeIdxRef.current = aIdx
      }

      setAsisActiveId(mProg < 1 ? (manualSteps[mIdx]?.id ?? null) : null)
      setTobeActiveId(aProg < 1 ? (autoSteps[aIdx]?.id ?? null) : null)

      if (mProg < 1 || aProg < 1) {
        raceRaf.current = requestAnimationFrame(tick)
      } else {
        setRaceRunning(false)
        setRaceDone(true)
        setAsisActiveId(null)
        setTobeActiveId(null)
      }
    }
    raceRaf.current = requestAnimationFrame(tick)
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        style={{ width: '95vw', height: '90vh' }}
        className="bg-surface-0 rounded-2xl shadow-xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
            {/* ── Header ─────────────────────────────────────────────────────── */}
            <div className="flex items-center gap-3 px-6 py-4 border-b border-border-subtle shrink-0">
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-ink">{processData.name}</span>
                <span className="label mt-0.5">Análisis detallado del proceso</span>
              </div>

              <div className="ml-auto flex items-center gap-3">
                {/* Race button */}
                <button
                  onClick={raceRunning ? doResetRace : startRace}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-normal ${
                    raceRunning
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-surface-0 text-ink-secondary border-border hover:border-primary hover:text-primary'
                  }`}
                >
                  {raceRunning ? '⏹ Detener' : raceDone ? '↺ Repetir carrera' : '▶ Iniciar Carrera'}
                </button>

                {/* Close button */}
                <button
                  onClick={onClose}
                  className="w-8 h-8 flex items-center justify-center rounded-full text-ink-tertiary hover:text-ink hover:bg-surface-2 transition-normal text-lg leading-none"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* ── Body: distribución 50/50 sin scroll ────────────────────────── */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">

            {/* ── AS-IS panel ────────────────────────────────────────────────── */}
            <div className="flex-1 min-h-0 flex flex-col border-b border-border-subtle">
              <div className="px-5 py-2.5 border-b border-border-subtle bg-surface-0 flex items-center gap-2.5 shrink-0">
                <span className="bg-surface-2 text-ink text-2xs font-bold tracking-label px-2.5 py-1 rounded-full">
                  AS-IS
                </span>
                <span className="text-xs text-ink-tertiary">Estado actual · Manual</span>
                {(raceRunning || raceDone) && (
                  <span className="ml-auto flex items-center gap-2">
                    <span className="text-xs font-mono text-ink-secondary tabular-nums">
                      <span ref={asisTimerRef}>{raceDone ? '10.0s' : ''}</span>
                    </span>
                    {tobeDone && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.25 }}
                        className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-full px-2.5 py-0.5"
                      >
                        <span className="text-[9px] uppercase tracking-wider text-red-400 font-semibold leading-none">
                          costo extra
                        </span>
                        <span
                          ref={costDisplayRef}
                          className="text-xs font-bold font-mono text-red-600 tabular-nums leading-none"
                        >
                          {formatCurrency(0)}
                        </span>
                      </motion.span>
                    )}
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0">
                <ProcessFlow
                  processData={processData}
                  mode="asis"
                  editable={false}
                  raceActiveStepId={asisActiveId}
                  raceCompletedIds={asisCompletedIds}
                  raceStepDurationSecs={asisStepDurSecs}
                />
              </div>
            </div>

            {/* ── TO-BE panel ────────────────────────────────────────────────── */}
            <div className="flex-1 min-h-0 flex flex-col bg-white">
              <div
                className="px-5 py-2.5 border-b border-emerald-100 flex items-center gap-2.5 shrink-0 bg-emerald-50"
              >
                <span className="bg-emerald-100 text-emerald-700 text-2xs font-bold tracking-label px-2.5 py-1 rounded-full">
                  TO-BE
                </span>
                <span className="text-xs text-emerald-600/70">Proceso optimizado · Automático</span>
                {(raceRunning || raceDone) && (
                  <span className="ml-auto text-xs font-mono tabular-nums">
                    {tobeDone ? (
                      <span className="text-emerald-600 font-semibold">
                        ✓ {autoSecsRef.current.toFixed(1)}s
                      </span>
                    ) : (
                      <span ref={tobeTimerRef} className="text-emerald-600" />
                    )}
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0">
                <ProcessFlow
                  processData={processData}
                  mode="tobe"
                  editable={false}
                  raceActiveStepId={tobeActiveId}
                  raceCompletedIds={tobeCompletedIds}
                  raceStepDurationSecs={tobeStepDurSecs}
                />
              </div>
            </div>

            </div>{/* end Body */}
          </motion.div>
    </div>
  )
}
