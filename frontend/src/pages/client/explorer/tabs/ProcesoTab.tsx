import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { processesApi } from '@/api/apiClient'
import type { Process, ProcessFlowData } from '@/types'
import { ProcessFlow } from '@/components/flow/ProcessFlow'
import { ProcessMetrics } from '@/components/flow/ProcessMetrics'
import { CascadeModal } from '@/components/flow/CascadeModal'
import { CascadeButton } from '@/components/flow/CascadeButton'
import { ViewModeSwitcher, type ViewMode } from '@/components/flow/ViewModeSwitcher'
import { formatCurrency } from '@/utils/format'

// ── Race helpers ──────────────────────────────────────────────────────────────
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
interface ProcesoTabProps {
  diagnosticId: string
  processes: Process[]
  initialProcessId?: string
}

// ── Component ─────────────────────────────────────────────────────────────────
export function ProcesoTab({ diagnosticId: _diagnosticId, processes, initialProcessId }: ProcesoTabProps) {
  // View mode: 'asis' y 'tobe' → pantalla completa inmersiva; 'compare' → split 50/50
  const [viewMode, setViewMode] = useState<ViewMode>('compare')

  // Cascada de riesgos (modal)
  const [riskPanelOpen, setRiskPanelOpen] = useState(false)

  // Process selection
  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null)
  const [processData, setProcessData]             = useState<ProcessFlowData | null>(null)
  const [loading, setLoading]                     = useState(false)
  const [metricsMode, setMetricsMode]             = useState<'asis' | 'tobe'>('asis')

  // Layout toggle para vistas individuales: false = filas (swimlane), true = escalonado (timeline)
  const [timelineLayout, setTimelineLayout] = useState(false)

  // Presentation (fullscreen) mode
  const [presentationMode, setPresentationMode] = useState(false)
  const [hideCounter, setHideCounter]           = useState(false)

  // Damage dashboard — post-race phases
  const [showProjection, setShowProjection] = useState(false)
  const [showVeredicto,  setShowVeredicto]  = useState(false)
  const [annualExtraCost, setAnnualExtraCost] = useState(0)
  const [showErrorCounter,  setShowErrorCounter]  = useState(false)
  const [showAbandonCounter, setShowAbandonCounter] = useState(false)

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

  // Refs (RAF — no re-renders)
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
  const asisTimerRef          = useRef<HTMLSpanElement>(null)
  const tobeTimerRef          = useRef<HTMLSpanElement>(null)
  const costDisplayRef        = useRef<HTMLSpanElement>(null)
  const errorCostDisplayRef   = useRef<HTMLSpanElement>(null)
  const abandonCostDisplayRef = useRef<HTMLSpanElement>(null)

  // Rate refs for extra counters
  const errorCostPerAnimSecRef   = useRef<number>(0)
  const abandonCostPerAnimSecRef = useRef<number>(0)
  const veredictoTimersRef       = useRef<ReturnType<typeof setTimeout>[]>([])



  // Mostrar contadores de daño escalonados cuando TO-BE termina
  useEffect(() => {
    if (!tobeDone) return
    const t1 = setTimeout(() => { if (errorCostPerAnimSecRef.current > 0) setShowErrorCounter(true) }, 800)
    const t2 = setTimeout(() => { if (abandonCostPerAnimSecRef.current > 0) setShowAbandonCounter(true) }, 1600)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [tobeDone])

  // Select initial process (from presentation slide) or priority process by default
  useEffect(() => {
    if (processes.length > 0 && !selectedProcessId) {
      if (initialProcessId && processes.find((p) => p.id === initialProcessId)) {
        setSelectedProcessId(initialProcessId)
      } else {
        const priority = processes.find((p) => p.is_priority) ?? processes[0]
        setSelectedProcessId(priority.id)
      }
    }
  }, [processes, selectedProcessId, initialProcessId])

  // Load process data
  useEffect(() => {
    if (!selectedProcessId) return
    setLoading(true)
    setProcessData(null)
    processesApi.getFull(selectedProcessId).then(({ data }) => {
      setProcessData(data)
      setLoading(false)
    })
  }, [selectedProcessId])

  // Reset race when process changes
  useEffect(() => {
    doResetRace()
    setRiskPanelOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProcessId])

  // RAF cleanup on unmount
  useEffect(() => {
    return () => { if (raceRaf.current) cancelAnimationFrame(raceRaf.current) }
  }, [])

  // Sincronizar métricas footer con el modo activo
  useEffect(() => {
    if (viewMode === 'asis') setMetricsMode('asis')
    else if (viewMode === 'tobe') setMetricsMode('tobe')
    // En 'compare', el usuario puede cambiar métricas manualmente
  }, [viewMode])

  // Resetear carrera al cambiar a modo de vista único (no tiene carrera)
  useEffect(() => {
    if (viewMode !== 'compare') doResetRace()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode])

  const selectedProcess = processes.find((p) => p.id === selectedProcessId)

  // FIX-2: detectar si los pasos tienen duraciones reales o usan el fallback de 30 min
  const hasRealTimings = processData
    ? processData.steps.some(s => s.avg_duration_minutes != null)
    : true

  function doResetRace() {
    if (raceRaf.current) cancelAnimationFrame(raceRaf.current)
    veredictoTimersRef.current.forEach(clearTimeout)
    veredictoTimersRef.current = []
    setRaceRunning(false)
    setRaceDone(false)
    setTobeDone(false)
    setShowProjection(false)
    setShowVeredicto(false)
    setShowErrorCounter(false)
    setShowAbandonCounter(false)
    setAnnualExtraCost(0)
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
    if (asisTimerRef.current)         asisTimerRef.current.textContent         = ''
    if (tobeTimerRef.current)         tobeTimerRef.current.textContent         = ''
    if (costDisplayRef.current)       costDisplayRef.current.textContent       = ''
    if (errorCostDisplayRef.current)  errorCostDisplayRef.current.textContent  = ''
    if (abandonCostDisplayRef.current) abandonCostDisplayRef.current.textContent = ''
  }

  function startRace() {
    if (!processData) return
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
    // Rate: weekly cost spread evenly over RACE_SECS animation seconds.
    // Consistent with total_annual_cost (real DB field), independent of step duration fallbacks.
    costPerAnimSecRef.current = (annualCost / 52) / RACE_SECS

    // Error cost rate — same cadence as labor cost (weekly cost / RACE_SECS)
    const annualCostErrors = Number(processData.annual_cost_errors ?? 0)
    errorCostPerAnimSecRef.current = annualCostErrors > 0
      ? (annualCostErrors / 52) / RACE_SECS
      : 0

    // Customer abandonment cost rate — real fields, no invented multipliers
    const abandonRate    = Number(processData.customer_abandonment_rate ?? 0)
    const costPerAbandon = Number(processData.customer_cost_per_abandonment ?? 0)
    const volumePeriod   = Number(processData.volume_per_period ?? 0)
    const freqFactor     = processData.frequency === 'daily' ? 22 : processData.frequency === 'weekly' ? 4.3 : 1
    const volumeMonthly  = volumePeriod * freqFactor
    const annualAbandonCost = (abandonRate / 100) * costPerAbandon * volumeMonthly * 12
    abandonCostPerAnimSecRef.current = (abandonRate > 0 && costPerAbandon > 0 && volumeMonthly > 0)
      ? (annualAbandonCost / 52) / RACE_SECS
      : 0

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

      if (tobeDoneRef.current && mProg < 1) {
        const wastedSecs = elapsed - tobeFinishedAtRef.current
        if (costDisplayRef.current)
          costDisplayRef.current.textContent = formatCurrency(wastedSecs * costPerAnimSecRef.current)
        if (errorCostDisplayRef.current && errorCostPerAnimSecRef.current > 0)
          errorCostDisplayRef.current.textContent = formatCurrency(wastedSecs * errorCostPerAnimSecRef.current)
        if (abandonCostDisplayRef.current && abandonCostPerAnimSecRef.current > 0)
          abandonCostDisplayRef.current.textContent = formatCurrency(wastedSecs * abandonCostPerAnimSecRef.current)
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

        // Proyección anual: usa el coste real del proceso directamente.
        // Prioridad: annual_cost_opportunity (coste específico de no actuar) > total_annual_cost.
        const opportunityCost = Number(processData?.annual_cost_opportunity ?? 0)
        const realAnnualCost  = Number(processData?.total_annual_cost ?? 0)
        setAnnualExtraCost(opportunityCost > 0 ? opportunityCost : realAnnualCost)

        // Fases de impacto escalonadas
        const t1 = setTimeout(() => setShowProjection(true), 600)
        const t2 = setTimeout(() => setShowVeredicto(true), 2400)
        veredictoTimersRef.current = [t1, t2]
      }
    }
    raceRaf.current = requestAnimationFrame(tick)
  }

  return (
    <div className="h-full w-full bg-surface-1 flex flex-col">

      {/* ── Barra de control ── */}
      <div className="bg-surface-0 border-b border-border-subtle px-6 py-2.5 flex items-center justify-between gap-4 shrink-0">
        {/* Process selector */}
        <div className="flex items-center gap-3 min-w-0">
          <span className="label shrink-0">Proceso:</span>
          {processes.length > 4 ? (
            <select
              value={selectedProcessId ?? ''}
              onChange={(e) => setSelectedProcessId(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-border bg-surface-0 text-ink-secondary focus:outline-none focus:border-primary focus:text-primary"
            >
              {processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.is_priority ? '★ ' : ''}{p.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap">
              {processes.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedProcessId(p.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-normal border ${
                    selectedProcessId === p.id
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-0 text-ink-secondary border-border hover:border-primary hover:text-primary'
                  }`}
                >
                  {p.is_priority && <span className="mr-1 text-amber-400 text-[10px]">★</span>}
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Cascada de riesgos — live bleeding cost widget */}
          {processData && (
            <CascadeButton
              processData={processData}
              isOpen={riskPanelOpen}
              onClick={() => setRiskPanelOpen(v => !v)}
            />
          )}

          {/* Selector de vistas 3-way */}
          <ViewModeSwitcher
            mode={viewMode}
            onChange={setViewMode}
            annualSaving={selectedProcess ? Number(selectedProcess.total_annual_cost ?? 0) * 0.6 : 0}
          />

          {/* Toggle escalonado — solo en vistas individuales */}
          {viewMode !== 'compare' && (
            <button
              onClick={() => setTimelineLayout(v => !v)}
              className={[
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border',
                timelineLayout
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-surface-0 text-ink-secondary border-border hover:border-primary hover:text-primary',
              ].join(' ')}
            >
              {timelineLayout ? '⏱ Escalonado' : '☰ Vista Filas'}
            </button>
          )}

          {/* Botón presentación — solo en modo comparar */}
          {viewMode === 'compare' && (
            <button
              onClick={() => setPresentationMode(true)}
              disabled={!processData}
              title="Ver la Carrera en pantalla completa"
              className={[
                'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200',
                'bg-indigo-600 text-white shadow-md shadow-indigo-500/30',
                'hover:bg-indigo-500 hover:shadow-lg hover:shadow-indigo-500/40 hover:-translate-y-px',
                'active:translate-y-0 active:shadow-sm',
                'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0',
                'animate-pulse-subtle',
              ].join(' ')}
            >
              <span className="text-base leading-none">▶</span>
              <span>Ver la Carrera</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Panels ── */}
      <AnimatePresence mode="wait">

      {/* ── Modo COMPARAR: split horizontal 50/50 ── */}
      {viewMode === 'compare' && (
        <motion.div
          key="compare"
          className="flex-1 min-h-0 flex flex-col"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
        {/* Contenido oculto en modo presentación (los refs se reasignan al overlay) */}
        {!presentationMode && <>

          {/* Panel AS-IS — arriba */}
          <div className="flex-1 min-h-0 flex flex-col border-b border-border-subtle">
            <div className="px-5 py-2 border-b border-border-subtle bg-surface-0 flex items-center gap-2.5 shrink-0">
              <span className="bg-slate-700 text-white text-2xs font-bold tracking-label px-2.5 py-1 rounded-full">
                Antes
              </span>
              <span className="text-xs text-slate-400 font-medium">Estado actual · Manual</span>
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
            <div className="relative flex-1 min-h-0">
              {/* Vignette de sangrado — aparece cuando TO-BE termina y AS-IS sigue */}
              <AnimatePresence>
                {tobeDone && !raceDone && (
                  <motion.div
                    key="bleed"
                    className="absolute inset-0 pointer-events-none z-20"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', times: [0, 0.5, 1] }}
                    style={{ boxShadow: 'inset 0 0 70px 24px rgba(239,68,68,0.28)' }}
                  />
                )}
              </AnimatePresence>
              {loading ? (
                <div className="flex items-center justify-center h-full text-ink-tertiary">
                  <div className="text-center">
                    <div className="animate-spin w-7 h-7 border-2 border-primary border-t-transparent rounded-full mx-auto mb-3" />
                    <p className="text-sm">Cargando proceso...</p>
                  </div>
                </div>
              ) : processData ? (
                <ProcessFlow
                  processData={processData}
                  mode="asis"
                  editable={false}
                  compact
                  fitViewPadding={0.06}
                  fitViewMaxZoom={2.0}
                  raceActiveStepId={(raceRunning || raceDone) ? asisActiveId : undefined}
                  raceCompletedIds={(raceRunning || raceDone) ? asisCompletedIds : undefined}
                  raceStepDurationSecs={(raceRunning || raceDone) ? asisStepDurSecs : undefined}
                  raceFinished={raceDone}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-ink-tertiary text-sm">
                  Selecciona un proceso
                </div>
              )}
            </div>
          </div>

          {/* Panel TO-BE — abajo */}
          <div className="flex-1 min-h-0 flex flex-col" style={{ background: 'rgba(236, 253, 245, 0.35)' }}>
            <div
              className="px-5 py-2 border-b border-emerald-100 flex items-center gap-2.5 shrink-0"
              style={{ background: 'rgba(236, 253, 245, 0.7)' }}
            >
              <span className="bg-emerald-600 text-white text-2xs font-bold tracking-label px-2.5 py-1 rounded-full">
                Ahora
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
              {processData ? (
                <ProcessFlow
                  processData={processData}
                  mode="tobe"
                  editable={false}
                  compact
                  fitViewPadding={0.06}
                  fitViewMaxZoom={2.0}
                  raceActiveStepId={(raceRunning || raceDone) ? tobeActiveId : undefined}
                  raceCompletedIds={(raceRunning || raceDone) ? tobeCompletedIds : undefined}
                  raceStepDurationSecs={(raceRunning || raceDone) ? tobeStepDurSecs : undefined}
                />
              ) : null}
            </div>
          </div>
        </>}{/* end !presentationMode */}
        </motion.div>
      )}

      {/* ── Modo AS-IS: pantalla completa inmersiva ── */}
      {viewMode === 'asis' && (
        <motion.div
          key="asis"
          className="flex-1 min-h-0 flex flex-col"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="px-5 py-2 border-b border-border-subtle bg-surface-0 flex items-center gap-2.5 shrink-0">
            <span className="bg-slate-700 text-white text-2xs font-bold tracking-label px-2.5 py-1 rounded-full">Antes</span>
            <span className="text-xs text-slate-400 font-medium">Estado actual · Manual</span>
          </div>
          <div className="flex-1 min-h-0">
            {loading ? (
              <div className="flex items-center justify-center h-full text-ink-tertiary">
                <div className="text-center">
                  <div className="animate-spin w-7 h-7 border-2 border-primary border-t-transparent rounded-full mx-auto mb-3" />
                  <p className="text-sm">Cargando proceso...</p>
                </div>
              </div>
            ) : processData ? (
              <ProcessFlow
                processData={processData}
                mode="asis"
                editable={false}
                compact={timelineLayout}
                fitViewPadding={0.04}
                fitViewMaxZoom={0.85}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-ink-tertiary text-sm">
                Selecciona un proceso para visualizarlo
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ── Modo TO-BE: pantalla completa inmersiva ── */}
      {viewMode === 'tobe' && (
        <motion.div
          key="tobe"
          className="flex-1 min-h-0 flex flex-col"
          style={{ background: 'rgba(236, 253, 245, 0.35)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            className="px-5 py-2 border-b border-emerald-100 flex items-center gap-2.5 shrink-0"
            style={{ background: 'rgba(236, 253, 245, 0.7)' }}
          >
            <span className="bg-emerald-600 text-white text-2xs font-bold tracking-label px-2.5 py-1 rounded-full">Ahora</span>
            <span className="text-xs text-emerald-600/70">Proceso optimizado · Automático</span>
          </div>
          <div className="flex-1 min-h-0">
            {loading ? (
              <div className="flex items-center justify-center h-full text-ink-tertiary">
                <div className="text-center">
                  <div className="animate-spin w-7 h-7 border-2 border-primary border-t-transparent rounded-full mx-auto mb-3" />
                  <p className="text-sm">Cargando proceso...</p>
                </div>
              </div>
            ) : processData ? (
              <ProcessFlow
                processData={processData}
                mode="tobe"
                editable={false}
                compact={timelineLayout}
                fitViewPadding={0.04}
                fitViewMaxZoom={0.85}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-ink-tertiary text-sm">
                Selecciona un proceso para visualizarlo
              </div>
            )}
          </div>
        </motion.div>
      )}

      </AnimatePresence>{/* end Panels */}

      {/* ── Metrics footer ── */}
      {/* ── Cascade modal ── */}
      <AnimatePresence>
        {riskPanelOpen && processData && (
          <CascadeModal
            processData={processData}
            onClose={() => setRiskPanelOpen(false)}
          />
        )}
      </AnimatePresence>

      {selectedProcess && (
        <div className="border-t border-border-subtle bg-surface-1 shrink-0">
          <div className="flex items-center justify-end px-4 pt-2 pb-0">
            <div className="flex items-center bg-surface-2 rounded-full p-0.5 gap-0.5 border border-border-subtle">
              <button
                onClick={() => setMetricsMode('asis')}
                className={`px-2.5 py-0.5 rounded-full text-2xs font-bold tracking-label transition-normal ${
                  metricsMode === 'asis'
                    ? 'bg-surface-0 text-ink shadow-sm border border-border-subtle'
                    : 'text-ink-tertiary hover:text-ink-secondary'
                }`}
              >
                Antes
              </button>
              <button
                onClick={() => setMetricsMode('tobe')}
                className={`px-2.5 py-0.5 rounded-full text-2xs font-bold tracking-label transition-normal ${
                  metricsMode === 'tobe'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-ink-tertiary hover:text-ink-secondary'
                }`}
              >
                Ahora
              </button>
            </div>
          </div>
          <ProcessMetrics process={selectedProcess} mode={metricsMode} />
        </div>
      )}

      {/* ── Overlay de presentación (pantalla completa) ── */}
      <AnimatePresence>
        {viewMode === 'compare' && presentationMode && processData && (
          <motion.div
            key="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[100] bg-slate-950 flex flex-col"
          >
            {/* ── Barra de control ── */}
            <div className="shrink-0 flex items-center gap-2 px-5 py-2 bg-slate-900 border-b border-slate-800 flex-wrap">
              <span className="text-white text-sm font-semibold break-words min-w-0 mr-1">
                {selectedProcess?.name ?? 'Proceso'}
              </span>

              {/* Veredicto final — aparece 2.4s después de raceDone */}
              <AnimatePresence>
                {showVeredicto && (
                  <motion.div
                    key="veredicto"
                    initial={{ opacity: 0, scale: 0.8, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: [0, 0, 0.2, 1] }}
                    className="flex items-center gap-2 bg-rose-950 border border-rose-700 rounded-lg px-3 py-1.5 shrink-0"
                  >
                    <span className="text-[9px] uppercase tracking-widest text-rose-400 font-bold whitespace-nowrap">Coste de no actuar</span>
                    <span className="text-sm font-black font-mono text-rose-200 tabular-nums whitespace-nowrap">
                      {formatCurrency(annualExtraCost / 52)}/sem
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center gap-2 ml-auto shrink-0 flex-wrap justify-end">
                {/* 1. Contador costo laboral — FIX-1: solo mostrar si hay datos de coste reales */}
                <AnimatePresence>
                  {tobeDone && Number(processData?.total_annual_cost ?? 0) > 0 && (
                    <motion.div
                      key="cost-labor"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center gap-1.5 bg-red-950/80 border border-red-800 rounded-full px-2.5 py-1 shrink-0"
                    >
                      <span className="text-[8px] uppercase tracking-widest text-red-400 font-bold whitespace-nowrap">Tiempo perdido</span>
                      {!hideCounter ? (
                        <span ref={costDisplayRef} className="text-xs font-black font-mono text-red-300 tabular-nums">
                          {formatCurrency(0)}
                        </span>
                      ) : (
                        <span className="text-xs font-black text-red-800 tracking-widest">···</span>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
                {/* FIX-1: badge cuando no hay datos de coste */}
                <AnimatePresence>
                  {tobeDone && Number(processData?.total_annual_cost ?? 0) === 0 && (
                    <motion.div
                      key="cost-missing"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center gap-1.5 bg-amber-950/80 border border-amber-700 rounded-full px-2.5 py-1 shrink-0"
                    >
                      <span className="text-[8px] uppercase tracking-widest text-amber-400 font-bold whitespace-nowrap">Sin datos de coste</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 2. Contador errores (staggered +0.8s) */}
                <AnimatePresence>
                  {tobeDone && showErrorCounter && (
                    <motion.div
                      key="cost-errors"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center gap-1.5 bg-orange-950/80 border border-orange-700 rounded-full px-2.5 py-1 shrink-0"
                    >
                      <span className="text-[8px] uppercase tracking-widest text-orange-400 font-bold whitespace-nowrap">Errores generados</span>
                      <span ref={errorCostDisplayRef} className="text-xs font-black font-mono text-orange-300 tabular-nums">
                        {formatCurrency(0)}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 3. Contador abandono clientes (staggered +1.6s) */}
                <AnimatePresence>
                  {tobeDone && showAbandonCounter && (
                    <motion.div
                      key="cost-abandon"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center gap-1.5 bg-rose-950/80 border border-rose-700 rounded-full px-2.5 py-1 shrink-0"
                    >
                      <span className="text-[8px] uppercase tracking-widest text-rose-400 font-bold whitespace-nowrap">Clientes en espera</span>
                      <span ref={abandonCostDisplayRef} className="text-xs font-black font-mono text-rose-300 tabular-nums">
                        {formatCurrency(0)}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Toggle ocultar números */}
                {tobeDone && (
                  <button
                    onClick={() => setHideCounter(v => !v)}
                    title={hideCounter ? 'Mostrar importes' : 'Ocultar importes'}
                    className="text-slate-500 hover:text-slate-300 transition-colors text-[10px] font-bold leading-none px-1 shrink-0"
                  >
                    {hideCounter ? '▶' : '◼'}
                  </button>
                )}

                {/* Botón carrera — solo visible durante/después de la carrera; pre-race usa el overlay */}
                {(raceRunning || raceDone) && (
                  <button
                    onClick={raceRunning ? doResetRace : startRace}
                    disabled={!processData}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-normal disabled:opacity-40 shadow-sm shrink-0 ${
                      raceRunning
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-slate-700 text-slate-200 border-slate-600 hover:bg-slate-600'
                    }`}
                  >
                    {raceRunning ? '⏹ Detener' : '↺ Repetir carrera'}
                  </button>
                )}

                {/* Salir */}
                <button
                  onClick={() => setPresentationMode(false)}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors text-sm shrink-0"
                  title="Salir de pantalla completa"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* ── Paneles + overlay intro ── */}
            <div className="relative flex-1 min-h-0 flex flex-col">

            {/* Intro overlay — cubre ambos paneles antes de iniciar la carrera */}
            <AnimatePresence>
              {!raceRunning && !raceDone && (
                <motion.div
                  key="intro-overlay"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.35 }}
                  className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-10 px-6"
                  style={{ background: 'rgba(2,6,23,0.86)', backdropFilter: 'blur(4px)' }}
                >
                  {/* Proceso info */}
                  <div className="text-center space-y-2">
                    <p className="text-slate-500 text-[10px] uppercase tracking-widest font-bold">Análisis de proceso</p>
                    <h1 className="text-white text-4xl font-black leading-tight max-w-2xl">
                      {selectedProcess?.name ?? 'Proceso'}
                    </h1>
                  </div>

                  {/* Stats clave */}
                  <div className="flex gap-8 flex-wrap justify-center">
                    {Number(processData.steps?.length ?? 0) > 0 && (
                      <div className="text-center">
                        <p className="text-4xl font-black text-slate-200 tabular-nums">{processData.steps.length}</p>
                        <p className="text-slate-500 text-xs mt-1 uppercase tracking-wider">pasos</p>
                      </div>
                    )}
                    {Number(processData.people_involved ?? 0) > 0 && (
                      <div className="text-center">
                        <p className="text-4xl font-black text-slate-200 tabular-nums">{processData.people_involved}</p>
                        <p className="text-slate-500 text-xs mt-1 uppercase tracking-wider">personas</p>
                      </div>
                    )}
                    {Number(processData.annual_cost_errors ?? 0) > 500 && (
                      <div className="text-center">
                        <p className="text-4xl font-black text-red-400 tabular-nums">
                          {formatCurrency(Number(processData.annual_cost_errors))}
                        </p>
                        <p className="text-slate-500 text-xs mt-1 uppercase tracking-wider">en errores / año</p>
                      </div>
                    )}
                    {Number(processData.growth_bottleneck_at_percent ?? 0) > 0 && (
                      <div className="text-center">
                        <p className="text-4xl font-black text-amber-400 tabular-nums">
                          +{processData.growth_bottleneck_at_percent}%
                        </p>
                        <p className="text-slate-500 text-xs mt-1 uppercase tracking-wider">hasta colapso</p>
                      </div>
                    )}
                  </div>

                  {/* FIX-2: aviso duraciones estimadas */}
                  {!hasRealTimings && (
                    <div className="flex items-center gap-2 bg-amber-950/70 border border-amber-700/60 rounded-xl px-4 py-2.5 max-w-lg text-center">
                      <span className="text-amber-400 text-sm shrink-0">⚠</span>
                      <p className="text-amber-300 text-[11px] font-medium">
                        Duraciones estimadas (30 min/paso) — añade tiempos reales en el editor para una carrera precisa
                      </p>
                    </div>
                  )}

                  {/* CTA principal */}
                  <div className="flex flex-col items-center gap-3">
                    <button
                      onClick={startRace}
                      disabled={!processData}
                      className="flex items-center gap-3 px-10 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-xl transition-all shadow-2xl shadow-indigo-950/70 hover:shadow-indigo-950/90 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40"
                    >
                      <span>▶</span>
                      <span>Iniciar la Carrera</span>
                    </button>
                    <p className="text-slate-600 text-xs">
                      Compara el proceso actual vs. el automatizado en tiempo real
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Panel AS-IS ── */}
            <div className="flex-1 min-h-0 flex flex-col border-b border-slate-800">
              <div className="shrink-0 px-5 py-2 flex items-center gap-2.5 bg-slate-900/60 border-b border-slate-800/60">
                <span className="bg-slate-700 text-slate-200 text-2xs font-black tracking-label px-2.5 py-0.5 rounded-full uppercase">Antes</span>
                <span className="text-xs text-slate-500 font-medium">Sin automatizar · Proceso manual</span>
                {(raceRunning || raceDone) && (
                  <span className="ml-auto text-sm font-black font-mono text-slate-300 tabular-nums">
                    <span ref={asisTimerRef}>{raceDone ? '—' : ''}</span>
                  </span>
                )}
              </div>
              {/* ── Panel de Proyección Anual (post-carrera, no tapa controles) ── */}
              <AnimatePresence>
                {showProjection && (
                  <motion.div
                    key="projection"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.45, ease: [0, 0, 0.2, 1] }}
                    className="shrink-0 overflow-hidden bg-slate-900/95 border-b border-red-900/60 backdrop-blur-sm"
                  >
                    <div className="px-6 py-3 flex items-center justify-between gap-6 flex-wrap">
                      <div>
                        <p className="text-[9px] uppercase tracking-widest text-red-400 font-bold mb-0.5">
                          Coste anual de este proceso — sin optimizar
                        </p>
                        <p className="text-xl font-black font-mono tabular-nums text-red-300">
                          {formatCurrency(annualExtraCost)}
                          <span className="text-sm font-semibold text-red-500 ml-1">/año</span>
                        </p>
                      </div>
                      <div className="flex flex-col gap-1 text-right">
                        {processData.growth_bottleneck_at_percent && (
                          <p className="text-xs text-amber-400 font-semibold">
                            Con solo +{processData.growth_bottleneck_at_percent}% de crecimiento, este proceso <span className="text-amber-300 font-black">colapsa</span>
                          </p>
                        )}
                        {(() => {
                          const delta = Number(processData.people_involved ?? 0) - Number(processData.target_people_involved ?? 0)
                          return delta > 0 ? (
                            <p className="text-xs text-slate-400 font-medium">
                              Necesitarás contratar <span className="text-white font-bold">{delta} personas más</span> sin automatizar
                            </p>
                          ) : null
                        })()}
                        {processData.growth_extra_cost_description && (
                          <p className="text-[11px] text-slate-500 italic max-w-xs text-right">
                            "{processData.growth_extra_cost_description}"
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="relative flex-1 min-h-0">
                {/* Vignette de sangrado */}
                <AnimatePresence>
                  {tobeDone && !raceDone && (
                    <motion.div
                      key="bleed-pres"
                      className="absolute inset-0 pointer-events-none z-20"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 1, 0] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', times: [0, 0.5, 1] }}
                      style={{ boxShadow: 'inset 0 0 80px 30px rgba(239,68,68,0.35)' }}
                    />
                  )}
                </AnimatePresence>

                <ProcessFlow
                  processData={processData}
                  mode="asis"
                  editable={false}
                  compact
                  fitViewPadding={0.06}
                  fitViewMaxZoom={2.0}
                  raceActiveStepId={(raceRunning || raceDone) ? asisActiveId : undefined}
                  raceCompletedIds={(raceRunning || raceDone) ? asisCompletedIds : undefined}
                  raceStepDurationSecs={(raceRunning || raceDone) ? asisStepDurSecs : undefined}
                />

              </div>
            </div>

            {/* ── Panel TO-BE ── */}
            <div className="flex-1 min-h-0 flex flex-col" style={{ background: '#FFFFFF' }}>
              <div
                className="shrink-0 px-5 py-2 flex items-center gap-2.5 border-b border-emerald-200"
                style={{ background: '#F0FDF4' }}
              >
                <span className="bg-emerald-600 text-white text-2xs font-black tracking-label px-2.5 py-0.5 rounded-full uppercase">Ahora</span>
                <span className="text-xs text-emerald-700/70">Con automatización · Proceso optimizado</span>
                {(raceRunning || raceDone) && (
                  <span className="ml-auto text-sm font-black font-mono tabular-nums">
                    {tobeDone ? (
                      <span className="text-emerald-600">✓ {autoSecsRef.current.toFixed(1)}s</span>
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
                  compact
                  fitViewPadding={0.06}
                  fitViewMaxZoom={2.0}
                  raceActiveStepId={(raceRunning || raceDone) ? tobeActiveId : undefined}
                  raceCompletedIds={(raceRunning || raceDone) ? tobeCompletedIds : undefined}
                  raceStepDurationSecs={(raceRunning || raceDone) ? tobeStepDurSecs : undefined}
                />
              </div>
            </div>

            </div>{/* end panels wrapper */}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  )
}
