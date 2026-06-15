import { motion } from 'framer-motion'
import type { Insight, InsightSeverity } from '@/types'
import { formatCurrency } from '@/utils/format'

// ── Severity config ───────────────────────────────────────────────────────────

const SEVERITY_CONFIG: Record<InsightSeverity, {
  bar: string
  bg: string
  badge: string
  badgeBg: string
  label: string
}> = {
  critical: {
    bar:     '#DC2626',
    bg:      '#FEF2F2',
    badge:   '#DC2626',
    badgeBg: '#FEE2E2',
    label:   'CRÍTICO',
  },
  high: {
    bar:     '#D97706',
    bg:      '#FFFBEB',
    badge:   '#92400E',
    badgeBg: '#FEF3C7',
    label:   'ALERTA',
  },
  medium: {
    bar:     '#3B82F6',
    bg:      '#EFF6FF',
    badge:   '#1D4ED8',
    badgeBg: '#DBEAFE',
    label:   'OBSERVACIÓN',
  },
}

const TYPE_ICON: Record<string, string> = {
  cross_process:     '⛓',
  person_risk:       '👤',
  error_cascade:     '⚡',
  duplicate_hotspot: '⊕',
  growth_cliff:      '📈',
}

// ── InsightCard ───────────────────────────────────────────────────────────────

function InsightCard({
  insight,
  index,
  onNavigate,
}: {
  insight: Insight
  index: number
  onNavigate?: (processId: string) => void
}) {
  const cfg = SEVERITY_CONFIG[insight.severity]

  // Bold the first number-like token in the evidence string
  const formattedEvidence = insight.evidence.replace(
    /(€[\d.,]+[KMk]?|[\d.,]+%|[\d.,]+ (horas?|personas?|pasos?|procesos?))/g,
    '<strong>$1</strong>',
  )

  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06, ease: 'easeOut' }}
      className="flex overflow-hidden rounded-xl border border-slate-100 shadow-xs"
      style={{ background: cfg.bg }}
    >
      {/* Left accent bar */}
      <div className="w-1 flex-shrink-0" style={{ background: cfg.bar }} />

      <div className="flex-1 px-4 py-3.5">
        <div className="flex items-start justify-between gap-3 mb-1">
          <div className="flex items-center gap-2">
            <span className="text-base leading-none" aria-hidden="true">
              {TYPE_ICON[insight.type] ?? '●'}
            </span>
            <p className="text-[13px] font-semibold text-slate-800 leading-snug">
              {insight.headline}
            </p>
          </div>

          {/* Severity badge */}
          <span
            className="flex-shrink-0 text-[9px] font-bold tracking-widest rounded-full px-2 py-0.5"
            style={{ color: cfg.badge, background: cfg.badgeBg }}
          >
            {cfg.label}
          </span>
        </div>

        <p
          className="text-[11px] text-slate-500 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: formattedEvidence }}
        />

        <div className="flex items-center justify-between mt-2">
          {insight.quantified_impact != null && insight.quantified_impact > 0 && (
            <span className="text-[11px] font-semibold" style={{ color: cfg.bar }}>
              Impacto: {formatCurrency(insight.quantified_impact)}/año
            </span>
          )}

          {onNavigate && insight.process_ids.length > 0 && (
            <button
              onClick={() => onNavigate(insight.process_ids[0])}
              className="ml-auto text-[11px] font-medium text-slate-500 hover:text-primary transition-fast flex items-center gap-0.5"
            >
              Ver proceso →
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

// ── Skeleton loader ───────────────────────────────────────────────────────────

function InsightSkeleton({ index }: { index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: [0.4, 0.8, 0.4] }}
      transition={{ duration: 1.4, delay: index * 0.1, repeat: Infinity }}
      className="flex overflow-hidden rounded-xl border border-slate-100 h-[72px]"
    >
      <div className="w-1 flex-shrink-0 bg-slate-200" />
      <div className="flex-1 px-4 py-3.5 space-y-2">
        <div className="h-3 bg-slate-200 rounded w-3/4" />
        <div className="h-2 bg-slate-100 rounded w-1/2" />
      </div>
    </motion.div>
  )
}

// ── InsightPanel ──────────────────────────────────────────────────────────────

export interface InsightPanelProps {
  insights: Insight[] | null
  loading: boolean
  generatedAt?: string
  onRefresh?: () => void
  onNavigateToProcess?: (processId: string) => void
}

export function InsightPanel({
  insights,
  loading,
  generatedAt,
  onRefresh,
  onNavigateToProcess,
}: InsightPanelProps) {
  if (!loading && (!insights || insights.length === 0)) return null

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <motion.span
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="inline-block w-1.5 h-1.5 rounded-full bg-primary"
          />
          <span className="text-[10px] uppercase tracking-widest font-semibold text-slate-500">
            Inteligencia Operativa
          </span>
        </div>

        <div className="flex items-center gap-3">
          {generatedAt && !loading && (
            <span className="text-[10px] text-slate-400">
              Actualizado {new Date(generatedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
            </span>
          )}
          {onRefresh && (
            <button
              onClick={onRefresh}
              className="text-[10px] font-medium text-primary hover:text-primary-dark transition-fast"
              title="Regenerar insights con IA"
            >
              ↻ Actualizar
            </button>
          )}
        </div>
      </div>

      {/* Cards */}
      <div className="space-y-2.5">
        {loading
          ? [0, 1, 2].map(i => <InsightSkeleton key={i} index={i} />)
          : insights!.map((insight, i) => (
              <InsightCard
                key={insight.id}
                insight={insight}
                index={i}
                onNavigate={onNavigateToProcess}
              />
            ))
        }
      </div>
    </div>
  )
}
