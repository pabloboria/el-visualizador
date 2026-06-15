import { useMemo } from 'react'
import type { Node, Edge } from 'reactflow'
import type { ProcessFlowData, ProcessStepRich, DataFlow } from '@/types'
import { colors } from '@/styles/theme'
import { applySwimLaneLayout, applyTimelineLayout } from '@/utils/layoutFlow'

export type FlowMode = 'asis' | 'tobe'

// ── Helpers ───────────────────────────────────────────────────────────────────

function edgeColor(flow: DataFlow, mode: FlowMode): string {
  if (mode === 'tobe') return colors.success
  if (!flow.is_manual_transfer || flow.transfer_method === 'api' || flow.transfer_method === 'automatic') {
    return colors.success
  }
  return colors.danger
}

function edgeDashed(flow: DataFlow): boolean {
  return Number(flow.latency_hours ?? 0) > 4
}


function nodeStyle(step: ProcessStepRich, mode: FlowMode) {
  const eliminated = mode === 'tobe' && step.to_be_is_eliminated
  const automated  = mode === 'tobe' ? step.to_be_is_automated : false
  const isAutoNow  = !step.is_manual

  let borderColor = '#CBD5E1'   // default: gris suave
  let background  = '#FFFFFF'
  let opacity     = 1

  if (eliminated) {
    opacity     = 0.35
    borderColor = '#94A3B8'
    background  = '#F1F5F9'
  } else if (automated || isAutoNow) {
    borderColor = colors.success
    background  = '#F0FDF4'
  } else if (step.is_single_point_of_failure) {
    borderColor = colors.warning
  } else if (step.is_bottleneck || step.is_error_prone) {
    borderColor = colors.danger
  }

  return { borderColor, background, opacity }
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useProcessFlow(
  processData: ProcessFlowData | null,
  mode: FlowMode,
  compact?: boolean,
  riskMode?: boolean,
): { nodes: Node[]; edges: Edge[] } {
  return useMemo(() => {
    if (!processData) return { nodes: [], edges: [] }

    const { steps, data_flows } = processData

    // ── Datos financieros del proceso (ProcessFlowData extends Process) ────────
    const freqFactor       = processData.frequency === 'daily' ? 22
      : processData.frequency === 'weekly' ? 4.3 : 1
    const volumeMonthly    = Number(processData.volume_per_period ?? 0) * freqFactor
    const annualCostErrors = Number(processData.annual_cost_errors ?? 0)
    const errorRateMonthly = Number(processData.error_rate_monthly ?? 0)
    const avgErrorCost     = Number(processData.avg_error_cost ?? 0)

    const errorProneSteps    = steps.filter(s => s.is_error_prone)
    const errorProneTotalMin = errorProneSteps.reduce((sum, s) => sum + Number(s.avg_duration_minutes ?? 0), 0)

    // ── Nodos ─────────────────────────────────────────────────────────────────
    const nodes: Node[] = steps
      .filter((s) => !(mode === 'tobe' && s.to_be_is_eliminated))
      .map((step, i) => {
        const { borderColor, background, opacity } = nodeStyle(step, mode)
        const type = 'stepNode'

        const position = { x: i * 260, y: 0 }  // timeline layout overrides this

        let riskLevel: 'spof' | 'bottleneck' | 'error' | null | undefined = undefined
        if (riskMode) {
          if (step.is_single_point_of_failure)  riskLevel = 'spof'
          else if (step.is_bottleneck)          riskLevel = 'bottleneck'
          else if (step.is_error_prone)         riskLevel = 'error'
          else                                  riskLevel = null
        }

        // Coste humano del paso
        const humanCostAnnual = step.persons.reduce((sum, p) => {
          return sum + Number(p.hourly_cost ?? 0) * Number(p.hours_week_on_step ?? 0) * 52
        }, 0)

        // Coste por errores atribuido proporcionalmente
        let errorCostAnnual = 0
        if (step.is_error_prone && errorProneTotalMin > 0 && annualCostErrors > 0) {
          errorCostAnnual = annualCostErrors * (Number(step.avg_duration_minutes ?? 0) / errorProneTotalMin)
        }

        const costData = (humanCostAnnual > 0 || errorCostAnnual > 0) ? {
          humanCostAnnual,
          errorCostAnnual,
          totalCostAnnual: humanCostAnnual + errorCostAnnual,
          volumeMonthly,
          errorRateMonthly,
          avgErrorCost,
        } : undefined

        return {
          id: step.id,
          type,
          position,
          data: {
            step,
            mode,
            borderColor,
            background,
            opacity,
            riskLevel,
            costData,
          },
          style: { opacity },
        }
      })

    // ── Grado de conectividad por paso: cuántos flujos entran + salen ──
    const degreeMap = new Map<string, number>()
    data_flows.forEach(f => {
      if (f.from_step_id) degreeMap.set(f.from_step_id, (degreeMap.get(f.from_step_id) ?? 0) + 1)
      if (f.to_step_id)   degreeMap.set(f.to_step_id,   (degreeMap.get(f.to_step_id)   ?? 0) + 1)
    })
    // También contar aplicaciones y personas como proxy de volumen de datos
    const activityMap = new Map<string, number>()
    steps.forEach(s => {
      const apps    = s.applications?.length ?? 0
      const persons = s.persons?.length ?? 0
      activityMap.set(s.id, apps + persons)
    })

    function edgeWidth(flow: DataFlow): number {
      const degree   = (degreeMap.get(flow.to_step_id ?? '') ?? 0)
                     + (degreeMap.get(flow.from_step_id ?? '') ?? 0)
      const activity = (activityMap.get(flow.to_step_id ?? '') ?? 0)
                     + (activityMap.get(flow.from_step_id ?? '') ?? 0)
      const score = degree * 2 + activity
      if (score === 0) return 2
      // 2 pts → 5px | 6 pts → 10px | 12 pts → 16px | 20+ pts → 24px
      return Math.round(Math.min(24, 3 + Math.pow(score, 0.68) * 4.2) * 2) / 2
    }

    function edgeOpacity(flow: DataFlow): number {
      const degree = (degreeMap.get(flow.to_step_id ?? '') ?? 0)
      return degree > 0 ? Math.min(1, 0.6 + degree * 0.08) : 0.6
    }

    // ── Edges ─────────────────────────────────────────────────────────────────
    const edges: Edge[] = data_flows
      .filter((f) => f.from_step_id && f.to_step_id)
      .filter((f) => {
        // En TO-BE, excluir edges que conectan pasos eliminados
        if (mode === 'tobe') {
          const fromElim = steps.find((s) => s.id === f.from_step_id)?.to_be_is_eliminated
          const toElim   = steps.find((s) => s.id === f.to_step_id)?.to_be_is_eliminated
          if (fromElim || toElim) return false
        }
        return true
      })
      .map((flow) => {
        const color   = edgeColor(flow, mode)
        const width   = edgeWidth(flow)
        const dashed  = edgeDashed(flow)
        const opacity = edgeOpacity(flow)
        return {
          id: flow.id,
          source: flow.from_step_id!,
          target: flow.to_step_id!,
          type: 'customEdge',
          data: { flow, mode, color, width, dashed, opacity, labelBg: null, fields: [] },
          style: { stroke: color, strokeWidth: width, strokeOpacity: opacity },
          animated: mode === 'tobe',
        }
      })

    // Garantizar que todos los pasos consecutivos estén conectados.
    // Si ya existe un edge entre dos pasos (via data_flows), no se duplica.
    // Si algún paso queda sin conexión de salida, se le agrega un edge automático.
    if (nodes.length > 1) {
      const connectedSources = new Set(edges.map((e) => e.source))
      const sorted = [...steps]
        .filter((s) => !(mode === 'tobe' && s.to_be_is_eliminated))
        .sort((a, b) => a.step_order - b.step_order)
      for (let i = 0; i < sorted.length - 1; i++) {
        if (!connectedSources.has(sorted[i].id)) {
          const autoColor = mode === 'tobe' ? colors.success : '#94A3B8'
          edges.push({
            id: `auto-${sorted[i].id}`,
            source: sorted[i].id,
            target: sorted[i + 1].id,
            type: 'customEdge',
            data: { flow: null, mode, color: autoColor, width: 2.5, dashed: true, noDataFlow: true },
            style: { stroke: autoColor, strokeWidth: 2.5 },
            animated: mode === 'tobe',
          })
        }
      }
    }

    const layoutedNodes = compact
      ? applyTimelineLayout(nodes, mode)
      : applySwimLaneLayout(nodes, mode)
    return { nodes: layoutedNodes, edges }
  }, [processData, mode, compact, riskMode])
}
