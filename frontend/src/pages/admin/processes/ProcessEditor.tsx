import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { processesApi } from '@/api/apiClient'
import type { Process, ProcessFlowData, ProcessStepRich } from '@/types'
import type { FlowMode } from '@/hooks/useProcessFlow'
import { ProcessFlow } from '@/components/flow/ProcessFlow'
import { AsisToBeSwitcher } from '@/components/flow/AsisToBeSwitcher'
import { ProcessMetrics } from '@/components/flow/ProcessMetrics'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { StepFormModal } from './StepFormModal'

export default function ProcessEditor() {
  const { diagnosticId, processId } = useParams()
  const navigate = useNavigate()

  const [process, setProcess]         = useState<Process | null>(null)
  const [processData, setProcessData] = useState<ProcessFlowData | null>(null)
  const [mode, setMode]               = useState<FlowMode>('asis')
  const [loading, setLoading]         = useState(true)
  const [editingStep, setEditingStep] = useState<ProcessStepRich | 'new' | null>(null)
  const [timelineLayout, setTimelineLayout] = useState(false)
  const [splitMode, setSplitMode]     = useState(false)
  const [splitRatio, setSplitRatio]   = useState(50)
  const splitContainerRef = useRef<HTMLDivElement>(null)
  const isDragging        = useRef(false)

  const reload = useCallback(async () => {
    if (!processId) return
    const [{ data: proc }, { data: full }] = await Promise.all([
      processesApi.get(processId),
      processesApi.getFull(processId),
    ])
    setProcess(proc)
    setProcessData(full)
    setLoading(false)
  }, [processId])

  useEffect(() => { reload() }, [reload])

  const handleStepSaved = () => {
    setEditingStep(null)
    reload()
  }

  return (
    <div className="flex flex-col h-screen">
      <Header
        title={process?.name ?? 'Editor de proceso'}
        subtitle={`Modo: ${mode === 'asis' ? 'Estado actual' : 'Estado objetivo'}`}
        actions={
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              ← Volver
            </Button>
            <Button size="sm" onClick={() => setEditingStep('new')}>
              + Añadir paso
            </Button>
          </div>
        }
      />

      {/* Toggle estado actual / estado objetivo */}
      <div className="bg-white border-b border-slate-100 px-6 py-3 flex items-center gap-4">
        <AsisToBeSwitcher
          mode={mode}
          onToggle={setMode}
          showSplit={splitMode}
          onToggleSplit={() => setSplitMode(v => !v)}
        />
        <button
          onClick={() => setTimelineLayout(v => !v)}
          className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
        >
          {timelineLayout ? '⏱ Escalonado' : '☰ Vista filas'}
        </button>
        <span className="text-xs text-slate-400 ml-auto">
          {splitMode ? 'Modo comparación — AS-IS · TO-BE' : 'Haz clic en un nodo para editarlo.'}
        </span>
      </div>

      {/* Canvas principal */}
      <div
        ref={splitContainerRef}
        className="flex-1 min-h-0 relative bg-[#F8FAFC] flex"
        style={{ height: '520px' }}
      >
        {loading ? (
          <div className="flex items-center justify-center w-full text-slate-400">
            <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full" />
          </div>
        ) : splitMode ? (
          <>
            {/* AS-IS panel */}
            <div className="relative overflow-hidden" style={{ width: `${splitRatio}%` }}>
              <div className="absolute top-2 left-3 z-10 bg-white/80 backdrop-blur-sm border border-slate-200 rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 uppercase tracking-widest">
                AS-IS
              </div>
              <ProcessFlow
                processData={processData}
                mode="asis"
                editable={false}
                compact={timelineLayout}
                onNodeEdit={setEditingStep}
              />
            </div>

            {/* Draggable divider */}
            <div
              className="w-1 bg-slate-200 hover:bg-blue-400 cursor-col-resize relative z-10 flex items-center justify-center transition-colors group shrink-0"
              onMouseDown={(e) => {
                isDragging.current = true
                const container = splitContainerRef.current
                if (!container) return
                const startX = e.clientX
                const startRatio = splitRatio
                const onMove = (mv: MouseEvent) => {
                  if (!isDragging.current) return
                  const rect = container.getBoundingClientRect()
                  const newRatio = Math.max(20, Math.min(80, startRatio + (mv.clientX - startX) / rect.width * 100))
                  setSplitRatio(newRatio)
                }
                const onUp = () => { isDragging.current = false; window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp) }
                window.addEventListener('mousemove', onMove)
                window.addEventListener('mouseup', onUp)
              }}
            >
              <div className="opacity-0 group-hover:opacity-100 bg-blue-500 rounded-full w-5 h-8 flex items-center justify-center transition-opacity">
                <span className="text-white text-[8px]">⇔</span>
              </div>
              {/* Delta labels */}
              {process && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col gap-1 items-center pointer-events-none">
                  {[
                    { label: 'horas/sem', delta: (process.target_hours_week ?? 0) - (process.total_hours_week ?? 0), unit: 'h' },
                    { label: 'personas', delta: (process.target_people_involved ?? 0) - (process.people_involved ?? 0), unit: '' },
                  ].filter(d => d.delta !== 0).map(d => (
                    <div key={d.label} className="bg-white border border-slate-200 rounded-full px-2 py-0.5 shadow-sm text-[9px] font-bold whitespace-nowrap"
                      style={{ color: d.delta < 0 ? '#10B981' : '#EF4444' }}>
                      {d.delta > 0 ? '+' : ''}{d.delta}{d.unit} {d.label}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* TO-BE panel */}
            <div className="relative overflow-hidden flex-1">
              <div className="absolute top-2 right-3 z-10 bg-primary/90 backdrop-blur-sm rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white uppercase tracking-widest">
                TO-BE
              </div>
              <ProcessFlow
                processData={processData}
                mode="tobe"
                editable={false}
                compact={timelineLayout}
                onNodeEdit={setEditingStep}
              />
            </div>
          </>
        ) : (
          <ProcessFlow
            processData={processData}
            mode={mode}
            editable={true}
            compact={timelineLayout}
            onNodeEdit={setEditingStep}
          />
        )}
      </div>

      {/* Métricas */}
      {process && (
        <div className="border-t border-slate-100">
          <ProcessMetrics process={process} mode={mode} />
        </div>
      )}

      {/* Modal de paso */}
      <AnimatePresence>
        {editingStep !== null && processId && (
          <StepFormModal
            processId={processId}
            step={editingStep === 'new' ? null : editingStep}
            onSave={handleStepSaved}
            onClose={() => setEditingStep(null)}
            nextOrder={(processData?.steps.length ?? 0) + 1}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
