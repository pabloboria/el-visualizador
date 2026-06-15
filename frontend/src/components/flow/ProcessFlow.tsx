import { useCallback, useEffect, useRef, useState } from 'react'
import ReactFlow, {
  Background,
  BackgroundVariant,
  Controls,
  useNodesState,
  useEdgesState,
  useReactFlow,
  addEdge,
  type Connection,
  ReactFlowProvider,
} from 'reactflow'
import 'reactflow/dist/style.css'

import type { ProcessFlowData, ProcessStepRich } from '@/types'
import type { FlowMode } from '@/hooks/useProcessFlow'
import { useProcessFlow } from '@/hooks/useProcessFlow'
import { StepNode } from '@/components/flow/nodes/StepNode'
import { DecisionNode } from '@/components/flow/nodes/DecisionNode'
import { LaneNode } from '@/components/flow/nodes/LaneNode'
import { CustomEdge } from '@/components/flow/edges/CustomEdge'
import { NodeDetailPanel } from '@/components/flow/NodeDetailPanel'
import { EdgeDetailPopover } from '@/components/flow/edges/EdgeDetailPopover'
import type { DataFlow } from '@/types'

const nodeTypes = {
  stepNode: StepNode,
  decisionNode: DecisionNode,
  laneNode: LaneNode,
}

const edgeTypes = {
  customEdge: CustomEdge,
}

interface ProcessFlowProps {
  processData: ProcessFlowData | null
  mode: FlowMode
  editable?: boolean
  onNodeEdit?: (step: ProcessStepRich) => void
  raceActiveStepId?: string | null
  raceCompletedIds?: string[]
  raceStepDurationSecs?: number
  interactive?: boolean    // false → static photo mode (no pan/zoom/selection)
  fitViewPadding?: number  // default 0.1
  fitViewMaxZoom?: number  // default 0.85; limitado para que nodos pequeños no se corten
  compact?: boolean        // true → timeline layout sin swimlanes (modo Comparar)
  focusNodeId?: string | null  // cuando cambia, fitView al nodo con esa id
  riskMode?: boolean       // true → nodos risky brillan, limpios se desvanecen
  raceFinished?: boolean   // true → carrera terminada, todos los nodos vuelven al 100%
}

function Flow({ processData, mode, editable = false, onNodeEdit, raceActiveStepId, raceCompletedIds, raceStepDurationSecs, interactive = true, fitViewPadding = 0.1, fitViewMaxZoom = 0.85, compact, focusNodeId, riskMode, raceFinished }: ProcessFlowProps) {
  const { nodes: initialNodes, edges: initialEdges } = useProcessFlow(processData, mode, compact, riskMode)

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [selectedStep, setSelectedStep] = useState<ProcessStepRich | null>(null)
  const [selectedEdge, setSelectedEdge] = useState<{ flow: DataFlow; fields: string[]; x: number; y: number } | null>(null)
  const { fitView } = useReactFlow()

  // Refs for stale-closure-safe onInit callback
  const stepIdsRef   = useRef<{ id: string }[]>([])
  const paddingRef   = useRef(fitViewPadding)
  const maxZoomRef   = useRef(fitViewMaxZoom)
  const initFiredRef = useRef(false)
  const prevFocusIdRef = useRef<string | null | undefined>(undefined)

  // Keep refs in sync every render
  stepIdsRef.current = initialNodes
    .filter(n => !n.id.startsWith('__lane__'))
    .map(n => ({ id: n.id }))
  paddingRef.current  = fitViewPadding
  maxZoomRef.current  = fitViewMaxZoom

  // Sincronizar cuando cambia el modo o el proceso
  useEffect(() => {
    setNodes(initialNodes)
    setEdges(initialEdges)
  }, [initialNodes, initialEdges, setNodes, setEdges])

  // fitView imperativo: solo en cambios post-montaje (onInit maneja el primer ajuste)
  useEffect(() => {
    if (!initFiredRef.current) return
    const stepIds = stepIdsRef.current
    if (stepIds.length === 0) return
    const timer = setTimeout(() => {
      fitView({ nodes: stepIds, padding: paddingRef.current, maxZoom: maxZoomRef.current, duration: 250 })
    }, 300)
    return () => clearTimeout(timer)
  }, [initialNodes, fitView])

  // Sincronizar estado de carrera en los nodos
  useEffect(() => {
    if (raceActiveStepId === undefined || raceFinished) {
      // Reset: limpiar raceState → nodos vuelven a opacidad completa
      setNodes(nds => nds.map(n => ({
        ...n,
        data: { ...n.data, raceState: undefined, raceStepDurationSecs: undefined },
      })))
      return
    }
    const completedSet = new Set(raceCompletedIds ?? [])
    setNodes(nds => nds.map(n => ({
      ...n,
      data: {
        ...n.data,
        raceState: n.id === raceActiveStepId ? 'active'
          : completedSet.has(n.id) ? 'past'
          : 'idle',
        raceStepDurationSecs: n.id === raceActiveStepId ? (raceStepDurationSecs ?? 2) : undefined,
      },
    })))
  }, [raceActiveStepId, raceCompletedIds, raceStepDurationSecs, raceFinished, setNodes])

  // fitView hacia un nodo específico (cascada de riesgos)
  useEffect(() => {
    if (focusNodeId === prevFocusIdRef.current) return
    prevFocusIdRef.current = focusNodeId
    if (!focusNodeId) return
    if (!nodes.some(n => n.id === focusNodeId)) return
    const timer = setTimeout(() => {
      fitView({ nodes: [{ id: focusNodeId }], padding: 0.45, maxZoom: 2, duration: 450 })
    }, 50)
    return () => clearTimeout(timer)
  }, [focusNodeId, fitView, nodes])

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  )

  const handleNodeClick = useCallback((_: React.MouseEvent, node: { id: string }) => {
    if (!interactive) return
    const step = processData?.steps.find((s) => s.id === node.id)
    if (!step) return
    if (editable && onNodeEdit) {
      onNodeEdit(step)
    } else {
      setSelectedStep(step)
    }
  }, [processData, editable, onNodeEdit])

  const handleEdgeClick = useCallback((evt: React.MouseEvent, edge: { data?: { flow?: DataFlow; fields?: string[] } }) => {
    if (!interactive) return
    const flow = edge.data?.flow
    if (!flow) return
    setSelectedStep(null)
    setSelectedEdge({ flow, fields: edge.data?.fields ?? [], x: evt.clientX, y: evt.clientY })
  }, [interactive])

  const handlePaneClick = useCallback(() => {
    setSelectedStep(null)
    setSelectedEdge(null)
  }, [])

  return (
    <div className="relative w-full h-full">
      <style>{`
        @keyframes edgeLeak {
          from { stroke-dashoffset: 0; }
          to   { stroke-dashoffset: -36; }
        }
        .edge-leak {
          animation: edgeLeak 1.8s linear infinite;
        }
      `}</style>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={editable ? onConnect : undefined}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={interactive}
        panOnDrag={interactive}
        zoomOnPinch={interactive}
        zoomOnDoubleClick={interactive}
        minZoom={0.3}
        maxZoom={fitViewMaxZoom}
        zoomOnScroll={false}
        fitView
        fitViewOptions={{ padding: fitViewPadding, maxZoom: fitViewMaxZoom }}
        defaultEdgeOptions={{ type: 'customEdge' }}
        onInit={(instance) => {
          initFiredRef.current = true
          const stepIds = stepIdsRef.current
          if (stepIds.length === 0) return
          // Backup: re-center after container finishes any CSS transitions
          setTimeout(() => {
            instance.fitView({ nodes: stepIds, padding: paddingRef.current, maxZoom: maxZoomRef.current, duration: 350 })
          }, 400)
        }}
      >
        <Background variant={BackgroundVariant.Dots} color="#C8D3DF" gap={24} size={1.5} />
        {interactive && <Controls className="!shadow-sm !border !border-slate-200 !rounded-xl overflow-hidden !z-40" />}
      </ReactFlow>

      {/* Panel lateral de detalle de nodo */}
      {selectedStep && (
        <NodeDetailPanel
          step={selectedStep}
          mode={mode}
          processData={processData}
          onClose={() => setSelectedStep(null)}
        />
      )}

      {/* Popover de detalle de arista */}
      {selectedEdge && (
        <EdgeDetailPopover
          flow={selectedEdge.flow}
          fields={selectedEdge.fields}
          screenX={selectedEdge.x}
          screenY={selectedEdge.y}
          onClose={() => setSelectedEdge(null)}
        />
      )}
    </div>
  )
}

export function ProcessFlow(props: ProcessFlowProps) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  )
}
