import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence, Reorder } from 'framer-motion'
import { companiesApi, diagnosticsApi, opportunitiesApi, processesApi } from '@/api/apiClient'
import type { DiagnosticSummary, Opportunity, PresentationStep, Process } from '@/types'
import { useBrandingStore } from '@/store/brandingStore'
import { ResumenTab } from './tabs/ResumenTab'
import { ProcesoTab } from './tabs/ProcesoTab'
import { PersonasTab } from './tabs/PersonasTab'
import { FugasTab } from './tabs/FugasTab'

import { ErroresTab } from './tabs/ErroresTab'
import { SimuladorTab } from './tabs/SimuladorTab'
import { PresentationMode } from './PresentationMode'
import { WarRoomView } from './WarRoomView'
import { CostTicker } from '@/components/CostTicker'
import { useUIStore } from '@/store/uiStore'
import { useAuthStore } from '@/store/authStore'

const TABS = [
  { id: 'resumen',   label: 'Resumen' },
  { id: 'procesos',  label: 'Mapa de Procesos' },
  { id: 'personas',  label: 'Análisis de Personas' },
  { id: 'fugas',     label: 'Fugas de Ingreso' },
  { id: 'errores',   label: 'Análisis de Errores' },
  { id: 'simulador', label: 'Simulador' },
]

export default function ExplorerPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const diagnosticId = searchParams.get('diagnostic')

  const [activeTab, setActiveTab] = useState('resumen')
  const [summary, setSummary]         = useState<DiagnosticSummary | null>(null)
  const [processes, setProcesses]     = useState<Process[]>([])
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [loading, setLoading]         = useState(true)
  const [presentationMode, setPresentationMode] = useState(false)
  const [warRoomView, setWarRoomView] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)
  const [configSlides, setConfigSlides] = useState<PresentationStep[]>([])
  const [configSaving, setConfigSaving] = useState(false)

  const { warRoomMode, headerPeek, setHeaderPeek, setTickerCost } = useUIStore()
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin'
  const { applyBranding } = useBrandingStore()

  const SLIDE_LABELS: Record<string, string> = {
    hook: 'El Problema', mandate: 'El Mandato', heatmap: 'Análisis de Personas',
    leakages: 'Fugas de Ingreso', process: 'Mapa de Proceso',
    scalability: 'Cliff de Escalabilidad', race_live: 'Carrera en Vivo',
    insights: 'Inteligencia Operativa', money_slide: 'Impacto Económico', close: 'Próximos Pasos',
  }

  const openConfigurator = async () => {
    if (!diagnosticId) return
    try {
      const { data } = await diagnosticsApi.getPresentation(diagnosticId)
      const steps = (data.presentation_steps as PresentationStep[]) ?? []
      if (steps.length > 0) {
        setConfigSlides(steps.sort((a, b) => a.order - b.order))
      } else {
        const defaults: PresentationStep[] = Object.entries(SLIDE_LABELS).map(([type, title], i) => ({
          id: `default-${i}`, type: type as PresentationStep['type'], title, order: i + 1,
        }))
        setConfigSlides(defaults)
      }
    } catch {
      const defaults: PresentationStep[] = Object.entries(SLIDE_LABELS).map(([type, title], i) => ({
        id: `default-${i}`, type: type as PresentationStep['type'], title, order: i + 1,
      }))
      setConfigSlides(defaults)
    }
    setConfigOpen(true)
  }

  const saveConfigurator = async () => {
    if (!diagnosticId) return
    setConfigSaving(true)
    try {
      const reordered = configSlides.map((s, i) => ({ ...s, order: i + 1 }))
      await diagnosticsApi.updatePresentation(diagnosticId, reordered)
      setConfigOpen(false)
    } finally {
      setConfigSaving(false)
    }
  }

  const handleExportPdf = async () => {
    if (!diagnosticId || exporting) return
    setExporting(true)
    try {
      const response = await diagnosticsApi.exportPdf(diagnosticId)
      const blob = new Blob([response.data as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `informe-${summary?.company_name ?? diagnosticId}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    if (!diagnosticId) {
      // Auto-cargar el diagnóstico más reciente de la empresa del usuario
      diagnosticsApi.list().then(({ data }) => {
        const filtered = user?.company_id
          ? data.filter((d) => d.company_id === user.company_id)
          : data
        const first = filtered[0]
        if (first) {
          navigate(`/client/explorer?diagnostic=${first.id}`, { replace: true })
        } else {
          setLoading(false)
        }
      }).catch(() => setLoading(false))
      return
    }
    Promise.all([
      diagnosticsApi.summary(diagnosticId),
      diagnosticsApi.get(diagnosticId),
      processesApi.list(diagnosticId),
      opportunitiesApi.list(diagnosticId),
    ]).then(([{ data: sum }, { data: diag }, { data: procs }, { data: opps }]) => {
      setSummary(sum)
      setProcesses(procs)
      setOpportunities(opps)
      setLoading(false)
      setTickerCost(sum.total_inefficiency_cost ?? 0)
      if (diag.company_id) {
        companiesApi.get(diag.company_id).then(({ data: company }) => applyBranding(company)).catch(() => {})
      }
    })
    return () => { setTickerCost(0) }
  }, [diagnosticId, navigate])

  if (!diagnosticId) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-slate-400">
        <p>No hay diagnósticos disponibles para tu empresa.</p>
        <p className="text-xs">Contacta con Apralize para activar tu diagnóstico.</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-[#3B82F6] border-t-transparent rounded-full" />
      </div>
    )
  }

  const isAdminPreview = user?.role === 'admin'

  return (
    <div className="min-h-screen bg-surface-1 flex flex-col">
      {/* ── Banner: admin en vista cliente ──────────────────────────────────── */}
      {isAdminPreview && (
        <div className="bg-[#1E3A5F] text-white px-6 py-2 flex items-center justify-between text-xs">
          <span>👁 Estás viendo la <strong>Vista Cliente</strong> de <strong>{summary?.company_name}</strong></span>
          <button
            onClick={() => { localStorage.removeItem('cost-ticker-start'); navigate(-1) }}
            className="px-3 py-1 bg-white/15 hover:bg-white/25 rounded-lg font-medium transition-colors"
          >
            ← Volver al admin
          </button>
        </div>
      )}

      {/* ── Header + Tabs (fade out in war room mode) ───────────────────────── */}
      <motion.div
        animate={{
          opacity: warRoomMode && !headerPeek ? 0 : 1,
          y:       warRoomMode && !headerPeek ? -12 : 0,
        }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        style={{
          zIndex:        headerPeek ? 50 : undefined,
          pointerEvents: warRoomMode && !headerPeek ? 'none' : undefined,
          position:      headerPeek ? 'relative' : undefined,
        }}
        onMouseLeave={() => setHeaderPeek(false)}
      >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="bg-surface-0 border-b border-border-subtle px-8 py-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink tracking-tight">{summary?.company_name}</h2>
          <p className="text-xs text-ink-tertiary mt-0.5 tracking-wide">Diagnóstico de procesos — Vista interactiva</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportPdf}
            disabled={exporting}
            className="px-4 py-1.5 rounded-full text-xs font-medium border border-border text-ink-secondary hover:bg-surface-2 transition-normal disabled:opacity-50"
          >
            {exporting ? 'Generando…' : '↓ Descargar Informe'}
          </button>
          <span className="label">Modo:</span>
          <button
            onClick={() => setPresentationMode(false)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-normal ${
              !presentationMode
                ? 'bg-primary text-white shadow-sm'
                : 'border border-border text-ink-secondary hover:bg-surface-2'
            }`}
          >
            Explorador
          </button>
          <button
            onClick={() => setPresentationMode(true)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-normal ${
              presentationMode
                ? 'bg-primary text-white shadow-sm'
                : 'border border-border text-ink-secondary hover:bg-surface-2'
            }`}
          >
            Presentación
          </button>
          <button
            onClick={() => { setWarRoomView(true); setPresentationMode(false) }}
            className="px-4 py-1.5 rounded-full text-xs font-medium border border-border text-ink-secondary hover:bg-[#0f1f38] hover:text-white hover:border-[#0f1f38] transition-normal"
            title="War Room — comparativa AS-IS vs TO-BE"
          >
            ⚔ War Room
          </button>
          {isAdmin && (
            <button
              onClick={openConfigurator}
              className="px-3 py-1.5 rounded-full text-xs font-medium border border-border text-ink-tertiary hover:bg-surface-2 hover:text-ink-secondary transition-normal"
              title="Configurar orden de slides"
            >
              ⚙
            </button>
          )}
        </div>
      </div>

      {/* ── Tabs ────────────────────────────────────────────────────────────── */}
      <div className="bg-surface-0 border-b border-border-subtle px-8">
        <nav aria-label="Secciones del diagnóstico">
          <div role="tablist" aria-orientation="horizontal" className="flex overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`tabpanel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-xs font-medium border-b-2 whitespace-nowrap transition-normal ${
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-ink-tertiary hover:text-ink-secondary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </nav>
      </div>
      </motion.div>

      {/* ── Contenido ───────────────────────────────────────────────────────── */}
      <div className="flex-1">
        <AnimatePresence mode="wait">
          {/* Tab 1: Resumen */}
          {activeTab === 'resumen' && summary && (
            <motion.div
              key="resumen"
              role="tabpanel"
              id="tabpanel-resumen"
              aria-labelledby="tab-resumen"
              tabIndex={0}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-8"
            >
              <ResumenTab
                diagnosticId={diagnosticId}
                summary={summary}
                processes={processes}
              />
            </motion.div>
          )}

          {/* Tab 2: Mapa de Procesos */}
          {activeTab === 'procesos' && (
            <motion.div
              key="procesos"
              role="tabpanel"
              id="tabpanel-procesos"
              aria-labelledby="tab-procesos"
              tabIndex={0}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col"
              style={{ height: 'calc(100vh - 130px)' }}
            >
              {diagnosticId && processes.length > 0 ? (
                <ProcesoTab diagnosticId={diagnosticId} processes={processes} />
              ) : (
                <div className="flex items-center justify-center h-64 text-slate-400">
                  No hay procesos en este diagnóstico
                </div>
              )}
            </motion.div>
          )}

          {/* Tab 3: Análisis de Personas */}
          {activeTab === 'personas' && diagnosticId && (
            <motion.div
              key="personas"
              role="tabpanel"
              id="tabpanel-personas"
              aria-labelledby="tab-personas"
              tabIndex={0}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <PersonasTab diagnosticId={diagnosticId} />
            </motion.div>
          )}

          {/* Tab 4: Fugas de Ingreso */}
          {activeTab === 'fugas' && diagnosticId && (
            <motion.div
              key="fugas"
              role="tabpanel"
              id="tabpanel-fugas"
              aria-labelledby="tab-fugas"
              tabIndex={0}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <FugasTab diagnosticId={diagnosticId} processes={processes} />
            </motion.div>
          )}


          {/* Tab 5: Análisis de Errores */}
          {activeTab === 'errores' && diagnosticId && (
            <motion.div
              key="errores"
              role="tabpanel"
              id="tabpanel-errores"
              aria-labelledby="tab-errores"
              tabIndex={0}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-8"
            >
              <ErroresTab diagnosticId={diagnosticId} processes={processes} />
            </motion.div>
          )}

          {/* Tab 6: Simulador */}
          {activeTab === 'simulador' && diagnosticId && (
            <motion.div
              key="simulador"
              role="tabpanel"
              id="tabpanel-simulador"
              aria-labelledby="tab-simulador"
              tabIndex={0}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <SimuladorTab diagnosticId={diagnosticId} summary={summary} processes={processes} />
            </motion.div>
          )}


        </AnimatePresence>
      </div>


      {/* ── War Room overlay ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {warRoomView && summary && (
          <WarRoomView
            diagnosticId={diagnosticId}
            summary={summary}
            opportunities={opportunities}
            onExit={() => setWarRoomView(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Presentation Mode overlay ──────────────────────────────────────── */}
      {presentationMode && summary && (
        <PresentationMode
          diagnosticId={diagnosticId}
          summary={summary}
          processes={processes}
          onExit={() => setPresentationMode(false)}
          onNavigateToProcess={() => {
            setPresentationMode(false)
            setActiveTab('procesos')
          }}
        />
      )}

      {/* ── Presentation Configurator Drawer (admin only) ─────────────────── */}
      <AnimatePresence>
        {configOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/40"
              onClick={() => setConfigOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 36 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-80 flex flex-col shadow-2xl"
              style={{ background: 'var(--color-surface-0)', borderLeft: '1px solid var(--color-border-subtle)' }}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle shrink-0">
                <div>
                  <p className="text-sm font-semibold text-ink">Configurar presentación</p>
                  <p className="text-xs text-ink-tertiary mt-0.5">Arrastra para reordenar · activa o desactiva slides</p>
                </div>
                <button onClick={() => setConfigOpen(false)} className="text-ink-tertiary hover:text-ink transition-colors text-sm">✕</button>
              </div>

              <div className="flex-1 overflow-y-auto py-3 px-3">
                <Reorder.Group
                  axis="y"
                  values={configSlides}
                  onReorder={setConfigSlides}
                  className="flex flex-col gap-1.5"
                  as="div"
                >
                  {configSlides.map((slide) => (
                    <Reorder.Item
                      key={slide.id}
                      value={slide}
                      as="div"
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-grab active:cursor-grabbing select-none"
                      style={{ background: 'var(--color-surface-1)', border: '1px solid var(--color-border-subtle)' }}
                      whileDrag={{ scale: 1.02, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 10 }}
                    >
                      <span className="text-ink-tertiary text-xs select-none">⠿</span>
                      <span className="flex-1 text-sm text-ink leading-snug">
                        {SLIDE_LABELS[slide.type] ?? slide.title}
                      </span>
                      <span className="text-[10px] font-mono text-ink-tertiary bg-surface-2 px-1.5 py-0.5 rounded shrink-0">
                        {slide.type}
                      </span>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              </div>

              <div className="shrink-0 px-4 py-4 border-t border-border-subtle flex gap-2">
                <button
                  onClick={() => setConfigOpen(false)}
                  className="flex-1 px-4 py-2 rounded-xl text-xs font-medium border border-border text-ink-secondary hover:bg-surface-2 transition-normal"
                >
                  Cancelar
                </button>
                <button
                  onClick={saveConfigurator}
                  disabled={configSaving}
                  className="flex-1 px-4 py-2 rounded-xl text-xs font-semibold bg-primary text-white hover:bg-blue-600 transition-normal disabled:opacity-60"
                >
                  {configSaving ? 'Guardando…' : 'Guardar orden'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
