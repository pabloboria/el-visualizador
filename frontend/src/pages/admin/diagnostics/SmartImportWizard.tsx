import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import type { AIExtractionResult, AIImportConfirmResult } from '@/types'
import { aiImportApi, insightsApi } from '@/api/apiClient'
import { WizardStepIndicator } from './import-shared/WizardStepIndicator'
import { Step0Transcript } from './import-steps/Step0Transcript'
import { Step1Processes } from './import-steps/Step1Processes'
import { Step2StepsAndFlows } from './import-steps/Step2StepsAndFlows'
import { Step3OpportunitiesLeakages } from './import-steps/Step3OpportunitiesLeakages'
import { Step4Confirm } from './import-steps/Step4Confirm'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'

type WizardStep = 0 | 1 | 2 | 3 | 4

interface WizardState {
  step: WizardStep
  transcripts: string[]
  extracting: boolean
  extractJobId: string | null
  extractError: string | null
  editedData: AIExtractionResult | null
  confirming: boolean
  confirmError: string | null
  confirmResult: AIImportConfirmResult | null
}

const INITIAL_STATE: WizardState = {
  step: 0,
  transcripts: [''],
  extracting: false,
  extractJobId: null,
  extractError: null,
  editedData: null,
  confirming: false,
  confirmError: null,
  confirmResult: null,
}

const PROGRESS_MESSAGES = [
  'Analizando la transcripción…',
  'Identificando procesos y pasos…',
  'Extrayendo personas y tiempos…',
  'Detectando aplicaciones y flujos…',
  'Calculando oportunidades de mejora…',
  'Identificando fugas de ingreso…',
  'Estructurando los datos…',
  'Casi listo…',
]

interface Props {
  diagnosticId: string
  onClose: () => void
  onImportComplete: () => void
}

const STORAGE_KEY = (id: string) => `wizard_transcripts_${id}`

export function SmartImportWizard({ diagnosticId, onClose, onImportComplete }: Props) {
  const [state, setState] = useState<WizardState>(() => {
    const saved = localStorage.getItem(STORAGE_KEY(diagnosticId))
    let transcripts = ['']
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) transcripts = parsed
      } catch {
        transcripts = [saved] // backwards compat con el formato anterior (string)
      }
    }
    return { ...INITIAL_STATE, transcripts }
  })

  const [progressIdx, setProgressIdx] = useState(0)

  useEffect(() => {
    if (!state.extracting) { setProgressIdx(0); return }
    const id = setInterval(() => setProgressIdx((i) => (i + 1) % PROGRESS_MESSAGES.length), 3000)
    return () => clearInterval(id)
  }, [state.extracting])

  const set = (patch: Partial<WizardState>) => setState((s) => ({ ...s, ...patch }))
  const [confirmBack, setConfirmBack] = useState(false)

  // Limpiar error de extracción cuando el usuario modifica las transcripciones
  const setTranscripts = (transcripts: string[]) => set({ transcripts, extractError: null })

  // Persist transcripts to localStorage
  useEffect(() => {
    const hasContent = state.transcripts.some((t) => t.trim().length > 0)
    if (hasContent) {
      localStorage.setItem(STORAGE_KEY(diagnosticId), JSON.stringify(state.transcripts))
    } else {
      localStorage.removeItem(STORAGE_KEY(diagnosticId))
    }
  }, [state.transcripts, diagnosticId])

  const extractMsg = (err: unknown, fallback: string): string => {
    const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) return detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join(', ')
    if (err instanceof Error) return err.message
    return fallback
  }

  const handleExtract = async () => {
    set({ extracting: true, extractError: null, extractJobId: null })
    try {
      const { data } = await aiImportApi.extractAsync(diagnosticId, state.transcripts)
      set({ extractJobId: data.job_id })

      const poll = async (): Promise<void> => {
        try {
          const { data: job } = await aiImportApi.pollJob(data.job_id)
          if (job.status === 'processing') {
            setTimeout(poll, 2500)
          } else if (job.status === 'done' && job.result) {
            set({ extracting: false, extractJobId: null, editedData: job.result as AIExtractionResult, step: 1 })
          } else {
            set({ extracting: false, extractJobId: null, extractError: job.error ?? 'Error desconocido en la extracción' })
          }
        } catch (err: unknown) {
          set({ extracting: false, extractJobId: null, extractError: extractMsg(err, 'Error al verificar el estado del procesamiento') })
        }
      }

      setTimeout(poll, 2500)
    } catch (err: unknown) {
      set({ extracting: false, extractJobId: null, extractError: extractMsg(err, 'Error desconocido') })
    }
  }

  const handleConfirm = async () => {
    if (!state.editedData || state.confirming) return
    set({ confirming: true, confirmError: null })
    try {
      const { data } = await aiImportApi.confirm(diagnosticId, {
        processes: state.editedData.processes,
        applications: state.editedData.applications,
        opportunities: state.editedData.opportunities,
        leakages: state.editedData.leakages,
        interviews: state.editedData.interviews,
      })
      set({ confirming: false, confirmResult: data })
      insightsApi.refresh(diagnosticId).catch(() => {})
      onImportComplete()
    } catch (err: unknown) {
      set({ confirming: false, confirmError: extractMsg(err, 'Error al guardar') })
    }
  }

  const canGoNext = () => {
    if (state.step === 0) return !!state.editedData
    return state.step < 4
  }

  const canGoPrev = () => state.step > 0 && state.step < 4 && !state.confirming

  const goNext = () => {
    if (state.step < 3) set({ step: (state.step + 1) as WizardStep })
    else if (state.step === 3) set({ step: 4 })
  }

  const goPrev = () => {
    if (state.step === 1) {
      setConfirmBack(true)
    } else if (state.step > 1) {
      set({ step: (state.step - 1) as WizardStep })
    }
  }

  const updateData = (patch: Partial<AIExtractionResult>) => {
    set({ editedData: state.editedData ? { ...state.editedData, ...patch } : null })
  }

  const isInputActive = () => {
    const el = document.activeElement
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
  }

  useKeyboardShortcut(
    { key: 'Escape', enabled: !state.confirming && state.step < 4 },
    onClose
  )

  useKeyboardShortcut(
    [
      { key: 'ArrowRight', enabled: canGoNext() },
      { key: 'ArrowLeft',  enabled: canGoPrev() },
    ],
    (e) => {
      if (isInputActive()) return
      if (e.key === 'ArrowRight') goNext()
      if (e.key === 'ArrowLeft')  goPrev()
    }
  )

  return (
    <>
    <AnimatePresence>
      <motion.div
        key="wizard-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      >
        <motion.div
          key="wizard-panel"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className={`bg-white rounded-2xl shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden transition-all duration-300 ${state.step === 2 ? 'max-w-[92vw]' : 'max-w-2xl'}`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="font-bold text-slate-800 text-base">Importación Inteligente</h2>
              <p className="text-xs text-slate-400 mt-0.5">Extracción automática desde transcripción</p>
            </div>
            {!state.extracting && !state.confirming && (
              <button
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none"
              >
                ✕
              </button>
            )}
          </div>

          {/* Step indicator */}
          {state.step > 0 && (
            <div className="px-6 pt-4 pb-2">
              <WizardStepIndicator current={state.step} />
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            {state.step === 0 && (
              <Step0Transcript
                transcripts={state.transcripts}
                setTranscripts={setTranscripts}
                onExtract={handleExtract}
                extracting={state.extracting}
                error={state.extractError}
                progressMessage={PROGRESS_MESSAGES[progressIdx]}
              />
            )}
            {state.step === 1 && state.editedData && (
              <Step1Processes
                processes={state.editedData.processes}
                onChange={(processes) => updateData({ processes })}
              />
            )}
            {state.step === 2 && state.editedData && (
              <Step2StepsAndFlows
                processes={state.editedData.processes}
                onChange={(processes) => updateData({ processes })}
              />
            )}
            {state.step === 3 && state.editedData && (
              <Step3OpportunitiesLeakages
                opportunities={state.editedData.opportunities}
                leakages={state.editedData.leakages}
                interviews={state.editedData.interviews}
                onChangeOpportunities={(opportunities) => updateData({ opportunities })}
                onChangeLeakages={(leakages) => updateData({ leakages })}
                onChangeInterviews={(interviews) => updateData({ interviews })}
              />
            )}
            {state.step === 4 && state.editedData && (
              <Step4Confirm
                data={state.editedData}
                confirming={state.confirming}
                result={state.confirmResult}
                error={state.confirmError}
                onConfirm={handleConfirm}
                onClose={onClose}
              />
            )}
          </div>

          {/* Footer navigation (steps 1-3) */}
          {state.step >= 1 && state.step <= 3 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100">
              <button
                onClick={goPrev}
                disabled={!canGoPrev()}
                className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900 disabled:opacity-40"
              >
                ← Anterior
              </button>
              <button
                onClick={goNext}
                disabled={!canGoNext()}
                className="px-5 py-2 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#2a4f7c] disabled:opacity-40 transition-colors"
              >
                Siguiente →
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>

    <ConfirmDialog
      open={confirmBack}
      title="Volver a la transcripción"
      message="Los datos extraídos se perderán y tendrás que volver a extraer. ¿Continuar?"
      confirmLabel="Volver"
      danger={false}
      onConfirm={() => { setConfirmBack(false); set({ step: 0, editedData: null, extractError: null }) }}
      onCancel={() => setConfirmBack(false)}
    />
    </>
  )
}
