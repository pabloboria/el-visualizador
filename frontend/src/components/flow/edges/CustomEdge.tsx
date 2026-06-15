import { memo } from 'react'
import {
  BaseEdge,
  EdgeLabelRenderer,
  getStraightPath,
  type EdgeProps,
} from 'reactflow'
import type { DataFlow } from '@/types'
import type { FlowMode } from '@/hooks/useProcessFlow'
import { colors } from '@/styles/theme'

interface CustomEdgeData {
  flow: DataFlow | null
  mode: FlowMode
  color: string
  width: number
  dashed: boolean
  opacity?: number
  labelBg: string
  noDataFlow?: boolean
}

/**
 * Edge visual encoding — grosor = volumen de datos (grado del paso), color = método de transferencia:
 *
 *  Auto / API          → green,  solid
 *  Manual copy-paste   → red,    dashed  8 4
 *  Manual email/verbal → orange, dashed  4 3
 *  No data_flow        → gray,   solid
 *
 *  strokeWidth → calculado en useProcessFlow por grado de conectividad (1.5..5.5)
 */
export const CustomEdge = memo((props: EdgeProps<CustomEdgeData>) => {
  const {
    id, sourceX, sourceY, targetX, targetY,
    sourcePosition, targetPosition,
    data, markerEnd,
  } = props

  const flow = data?.flow

  let stroke          = '#CBD5E1'
  let strokeDasharray: string | undefined

  if (data?.noDataFlow) {
    stroke          = data.mode === 'tobe' ? colors.success : '#94A3B8'
    strokeDasharray = '5 5'
  } else if (data?.mode === 'tobe') {
    stroke = colors.success
  } else if (flow) {
    const isAuto = !flow.is_manual_transfer
      || flow.transfer_method === 'api'
      || flow.transfer_method === 'automatic'

    if (isAuto) {
      stroke = colors.success
    } else if (flow.transfer_method === 'copy_paste') {
      stroke          = colors.danger
      strokeDasharray = '8 4'
    } else if (flow.transfer_method === 'email' || flow.transfer_method === 'verbal') {
      stroke          = colors.leakage
      strokeDasharray = '4 3'
    } else if (flow.error_risk === 'medium') {
      // Medium risk non-auto transfer: amber dashed
      stroke          = '#D97706'
      strokeDasharray = '6 3'
    } else {
      stroke          = colors.leakage
      strokeDasharray = '4 3'
    }
  }

  // Risk icons: midpoint annotations for high-signal flows
  const isDuplicateCopyPaste = flow?.is_duplicate_entry && flow?.transfer_method === 'copy_paste'
  const isHighLatency        = (flow?.latency_hours ?? 0) > 24

  const strokeWidth   = data?.width ?? 1.5
  const strokeOpacity = data?.opacity ?? 1

  // Glow: rendered as a wider, low-opacity SVG path — no CSS filter (avoids
  // compositing artifacts and per-frame pixelation during dashoffset animation).
  const needsGlow = strokeWidth >= 6

  // Bleeding animation: manual transfers in AS-IS "flow" to show constant loss
  const isLeaking = data?.mode === 'asis' && flow && (
    flow.transfer_method === 'copy_paste' ||
    flow.transfer_method === 'email' ||
    flow.transfer_method === 'verbal'
  )

  const [edgePath, labelX, labelY] = getStraightPath({
    sourceX, sourceY,
    targetX, targetY,
  })

  const METHOD_ICON: Record<string, string> = {
    api:       'API',
    automatic: 'Auto',
    copy_paste:'C/P',
    email:     'Email',
    verbal:    'Verbal',
  }
  const icon = data?.mode !== 'tobe' && flow?.transfer_method
    ? METHOD_ICON[flow.transfer_method]
    : null

  return (
    <>
      {/* Glow layer — separate SVG path, rendered before the main stroke.
          Using a plain <path> here avoids CSS filter compositing entirely,
          which is the root cause of pixelation artifacts on thick/animated edges. */}
      {needsGlow && (
        <path
          d={edgePath}
          stroke={stroke}
          strokeWidth={strokeWidth + Math.round(strokeWidth * 0.6)}
          strokeOpacity={0.10}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        // @ts-ignore
        className={isLeaking ? 'edge-leak' : undefined}
        style={{
          stroke,
          strokeWidth,
          strokeDasharray,
          strokeOpacity,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          // No CSS filter — glow is handled by the SVG path above
        }}
        interactionWidth={18}
      />

      {(icon || isDuplicateCopyPaste || isHighLatency) && (
        <EdgeLabelRenderer>
          {/* Method icon */}
          {icon && (
            <div
              className="nodrag nopan"
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
                pointerEvents: 'none',
                fontSize: 10,
                lineHeight: 1,
                color: stroke,
                background: 'rgba(255,255,255,0.92)',
                border: `1.5px solid ${stroke}`,
                borderRadius: '50%',
                width: 18,
                height: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 0 2px rgba(255,255,255,0.7)',
              }}
            >
              {icon}
            </div>
          )}
          {/* Duplicate data entry icon — two overlapping squares */}
          {isDuplicateCopyPaste && (
            <div
              className="nodrag nopan"
              title="Reentrada manual de datos duplicados"
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX + 22}px,${labelY}px)`,
                pointerEvents: 'none',
                fontSize: 9,
                lineHeight: 1,
                color: colors.danger,
                background: '#FEF2F2',
                border: `1.5px solid ${colors.danger}`,
                borderRadius: 4,
                width: 18,
                height: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
              }}
            >
              ⊕
            </div>
          )}
          {/* High latency icon — clock with hours */}
          {isHighLatency && (
            <div
              className="nodrag nopan"
              title={`Latencia: ${flow?.latency_hours}h`}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX + (isDuplicateCopyPaste ? 44 : 22)}px,${labelY}px)`,
                pointerEvents: 'none',
                fontSize: 8,
                lineHeight: 1,
                color: '#92400E',
                background: '#FEF3C7',
                border: '1.5px solid #D97706',
                borderRadius: 4,
                padding: '1px 4px',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                whiteSpace: 'nowrap',
                fontWeight: 600,
              }}
            >
              ⏱ {flow?.latency_hours}h
            </div>
          )}
        </EdgeLabelRenderer>
      )}
    </>
  )
})

CustomEdge.displayName = 'CustomEdge'
