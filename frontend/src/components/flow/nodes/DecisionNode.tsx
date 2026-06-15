import { memo } from 'react'
import { Handle, Position, type NodeProps } from 'reactflow'
import type { ProcessStepRich } from '@/types'
import type { FlowMode } from '@/hooks/useProcessFlow'
import { colors } from '@/styles/theme'

interface DecisionNodeData {
  step: ProcessStepRich
  mode: FlowMode
  borderColor: string
  background: string
}

export const DecisionNode = memo(({ data, selected }: NodeProps<DecisionNodeData>) => {
  const { step, borderColor } = data
  const size = 96
  const innerSize = size * 0.72
  const offset = (size - innerSize) / 2

  return (
    <div
      style={{
        width: size,
        height: size,
        position: 'relative',
        filter: 'drop-shadow(0 1px 3px rgba(15,23,42,0.08)) drop-shadow(0 4px 10px rgba(15,23,42,0.05))',
      }}
    >
      {/* Diamond shape */}
      <div
        style={{
          width: innerSize,
          height: innerSize,
          transform: 'rotate(45deg)',
          background: '#FFF7ED',
          border: `2px solid ${selected ? colors.accent : borderColor}`,
          position: 'absolute',
          top: offset,
          left: offset,
          borderRadius: 6,
        }}
      />

      {/* Text centered (counter-rotated) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '10px',
        }}
      >
        <p className="text-[10px] font-semibold text-amber-900 text-center leading-tight line-clamp-3">
          {step.name}
        </p>
      </div>

      <Handle
        type="target"
        position={Position.Left}
        style={{ left: -4, top: '50%' }}
        className="!w-2 !h-2 !bg-white !border-2 !border-amber-300"
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ right: -4, top: '50%' }}
        className="!w-2 !h-2 !bg-white !border-2 !border-amber-300"
      />
      <Handle
        type="source"
        id="bottom"
        position={Position.Bottom}
        className="!w-2 !h-2 !bg-white !border-2 !border-amber-300"
      />
    </div>
  )
})

DecisionNode.displayName = 'DecisionNode'
