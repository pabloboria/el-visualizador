import { memo } from 'react'
import type { NodeProps } from 'reactflow'

interface LaneNodeData {
  personName: string
  personRole: string | null
  laneIndex: number
  laneHeight: number
  labelWidth: number
  totalWidth: number
  isLast: boolean
}

const LANE_BG_EVEN = 'rgba(241,245,249,0.5)'
const LANE_BG_ODD  = 'rgba(255,255,255,0.5)'

const AVATAR_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

export const LaneNode = memo(({ data }: NodeProps<LaneNodeData>) => {
  const { personName, personRole, laneIndex, laneHeight, labelWidth, totalWidth, isLast } = data
  const isEven   = laneIndex % 2 === 0
  const initial  = personName?.[0]?.toUpperCase() ?? '?'
  const avatarBg = AVATAR_COLORS[laneIndex % AVATAR_COLORS.length]

  return (
    <div style={{ width: totalWidth, height: laneHeight, position: 'relative', pointerEvents: 'none' }}>
      {/* Fondo del carril */}
      <div
        style={{
          position: 'absolute', inset: 0,
          background: isEven ? LANE_BG_EVEN : LANE_BG_ODD,
          borderBottom: isLast ? 'none' : '1px solid rgba(203,213,225,0.6)',
        }}
      />

      {/* Columna de etiqueta izquierda — dark navy ejecutivo */}
      <div
        style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: labelWidth,
          borderRight: '1px solid rgba(15,31,56,0.4)',
          background: '#0F1F38',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', gap: 5, padding: '0 8px',
        }}
      >
        {/* Avatar con inicial */}
        <div
          style={{
            width: 30, height: 30, borderRadius: '50%',
            background: avatarBg, flexShrink: 0,
            border: '2px solid rgba(255,255,255,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <span style={{ color: 'white', fontSize: 11, fontWeight: 700 }}>{initial}</span>
        </div>

        {/* Nombre */}
        <span
          style={{
            fontSize: 11, fontWeight: 700, color: 'white',
            textAlign: 'center', lineHeight: 1.25,
            maxWidth: labelWidth - 16, wordBreak: 'break-word',
          }}
        >
          {personName}
        </span>

        {/* Rol (opcional) */}
        {personRole && (
          <span
            style={{
              fontSize: 9, color: 'rgba(255,255,255,0.60)',
              textAlign: 'center', lineHeight: 1.1,
              textTransform: 'uppercase', letterSpacing: '0.08em',
              maxWidth: labelWidth - 16, wordBreak: 'break-word',
            }}
          >
            {personRole}
          </span>
        )}
      </div>
    </div>
  )
})

LaneNode.displayName = 'LaneNode'
