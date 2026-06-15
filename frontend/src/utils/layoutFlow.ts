import type { Node } from 'reactflow'
import type { ProcessStepRich } from '@/types'

// ── Constants ──────────────────────────────────────────────────────────────────

export const TIMELINE_NODE_HEIGHT  = 116   // base height — enough for 3 lines of name text
export const CRITICAL_NODE_HEIGHT  = 144   // taller for slow steps so they stand out
export const CRITICAL_MINUTES      = 240   // >4h triggers red glow

const TARGET_CANVAS_WIDTH = 1800  // ideal total content width (más espacio para nodos legibles)
const MIN_NODE_W          = 220   // minimum width — garantiza que títulos de ~55 chars quepan en 3 líneas
const MAX_NODE_W          = 520   // cap — avoids absurdly wide single nodes
const MIN_GAP             = 24    // px between nodes when wait_time = 0

const MIN_NODE_H = 116  // height for the shortest step in the process (3 lines of text + padding)
const MAX_NODE_H = 220  // height for the longest step in the process
const Y_CENTER   = 160  // vertical center axis — all node handles align here

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Node width proportional to duration.
 *  scale = px per minute, derived from total process duration. */
function nodeWidth(durMinutes: number, scale: number): number {
  return Math.min(MAX_NODE_W, Math.max(MIN_NODE_W, MIN_NODE_W + durMinutes * scale))
}

/** Wait gap between nodes.
 *  Logarithmic so a 48h wait doesn't explode the canvas,
 *  but is still visibly larger than a 30-min wait.
 *  0 min → 24px | 30 min → ~60px | 480 min → ~98px | 2880 min → ~110px */
function waitGap(waitMinutes: number): number {
  if (waitMinutes <= 0) return MIN_GAP
  return Math.min(110, Math.max(MIN_GAP, Math.log10(waitMinutes + 1) * 38))
}

// ── Main export ────────────────────────────────────────────────────────────────

/**
 * Positions nodes on a horizontal timeline where:
 * - node WIDTH  ∝ step duration  (the "slow" step is physically wider)
 * - gap before  ∝ wait_time      (idle time is visible empty space)
 *
 * - node HEIGHT ∝ step duration  (taller = longer step, all centered on Y_CENTER)
 * Decision nodes keep a fixed square size.
 */
export function applyTimelineLayout(
  nodes: Node[],
  mode: 'asis' | 'tobe',
): Node[] {
  if (nodes.length === 0) return nodes

  // Sort by step_order so we process the timeline left → right
  const sorted = [...nodes].sort((a, b) => {
    const sa = (a.data as { step: ProcessStepRich }).step
    const sb = (b.data as { step: ProcessStepRich }).step
    return (sa?.step_order ?? 0) - (sb?.step_order ?? 0)
  })

  // Compute durations in the current mode
  const durations = sorted.map((node) => {
    const step = (node.data as { step: ProcessStepRich }).step
    if (!step) return 0
    if (node.type === 'decisionNode') return 0  // decision nodes get MIN_NODE_W
    return mode === 'tobe'
      ? Number(step.to_be_duration_minutes ?? step.avg_duration_minutes ?? 0)
      : Number(step.avg_duration_minutes ?? 0)
  })

  const totalDur = durations.reduce((s, d) => s + d, 0) || 1

  // Scale factor: px per minute. At least 2.5 so short processes don't look tiny
  const scale = Math.max(2.5, (TARGET_CANVAS_WIDTH - nodes.length * MIN_NODE_W) / totalDur)

  // Height normalization — map each step's duration to [MIN_NODE_H, MAX_NODE_H]
  const nonZeroDurs = durations.filter(d => d > 0)
  const minDur  = nonZeroDurs.length ? Math.min(...nonZeroDurs) : 0
  const maxDur  = nonZeroDurs.length ? Math.max(...nonZeroDurs) : 1
  const durSpan = (maxDur - minDur) || 1

  // Build positioned nodes
  let x = 40

  const positionedById = new Map<string, Node>()

  sorted.forEach((node, i) => {
    const step = (node.data as { step: ProcessStepRich }).step
    const dur  = durations[i]

    // Wait gap before this node (not applied to the first node)
    const wait = i > 0 && mode === 'asis'
      ? Number(step?.wait_time_minutes ?? 0)
      : 0
    const gap = i === 0 ? 0 : waitGap(wait)

    x += gap

    // Determine if this step is critical (slow) for visual treatment
    const totalMinutes = dur + (mode === 'asis' ? Number(step?.wait_time_minutes ?? 0) : 0)
    const isCrit = node.type !== 'decisionNode' && totalMinutes > CRITICAL_MINUTES

    const baseW = node.type === 'decisionNode'
      ? 96   // decision nodes keep their square size
      : nodeWidth(dur, scale)
    // Critical nodes get 15% extra width so they stand out even more
    const w = isCrit ? Math.min(MAX_NODE_W, Math.round(baseW * 1.15)) : baseW

    // Height proportional to duration within this process [MIN_NODE_H, MAX_NODE_H]
    const frac = dur > 0 ? (dur - minDur) / durSpan : 0
    const h    = dur > 0
      ? Math.round(MIN_NODE_H + frac * (MAX_NODE_H - MIN_NODE_H))
      : MIN_NODE_H

    positionedById.set(node.id, {
      ...node,
      position: { x, y: Y_CENTER - Math.round(h / 2) },
      data: {
        ...node.data,
        nodeWidth: w,
        nodeHeight: h,
        waitGapPx: gap,   // expose so the node can optionally render a wait label
        waitMinutes: wait,
      },
    })

    x += w + MIN_GAP
  })

  // Return in original order (ReactFlow expects stable ordering)
  return nodes.map((n) => positionedById.get(n.id) ?? n)
}

// ── Swim Lane Layout ───────────────────────────────────────────────────────────

const MIN_LANE_H   = 156   // minimum lane height (MIN_NODE_H + LANE_PADDING + 8px buffer)
const LANE_PADDING = 48    // total vertical margin per lane (24px top + 24px bottom)
export const LANE_HEIGHT = MIN_LANE_H  // kept for any external references
const LANE_LABEL_W       = 140   // fixed-width label column on the left
const STEP_START_X       = LANE_LABEL_W + 16  // x offset for first step node

/**
 * Positions nodes in horizontal swim lanes — one lane per person.
 * Lane assignment uses the first person in step.persons[].
 * Steps without persons are placed in a "Sin asignar" fallback lane.
 * Lane height adapts dynamically to the tallest node in that lane.
 * Returns lane background nodes (laneNode type) + positioned step nodes.
 */
export function applySwimLaneLayout(
  nodes: Node[],
  mode: 'asis' | 'tobe',
): Node[] {
  if (nodes.length === 0) return nodes

  // Sort by step_order
  const sorted = [...nodes].sort((a, b) => {
    const sa = (a.data as { step: ProcessStepRich }).step
    const sb = (b.data as { step: ProcessStepRich }).step
    return (sa?.step_order ?? 0) - (sb?.step_order ?? 0)
  })

  // Compute durations
  const durations = sorted.map((node) => {
    const step = (node.data as { step: ProcessStepRich }).step
    if (!step) return 0
    if (node.type === 'decisionNode') return 0
    return mode === 'tobe'
      ? Number(step.to_be_duration_minutes ?? step.avg_duration_minutes ?? 0)
      : Number(step.avg_duration_minutes ?? 0)
  })

  const totalDur    = durations.reduce((s, d) => s + d, 0) || 1
  const scale       = Math.max(2.5, (TARGET_CANVAS_WIDTH - nodes.length * MIN_NODE_W) / totalDur)
  const nonZeroDurs = durations.filter(d => d > 0)
  const minDur      = nonZeroDurs.length ? Math.min(...nonZeroDurs) : 0
  const maxDur      = nonZeroDurs.length ? Math.max(...nonZeroDurs) : 1
  const durSpan     = (maxDur - minDur) || 1

  // ── Pasada 1: Assign lanes ─────────────────────────────────────────────────
  const laneMap  = new Map<string, number>()
  const laneInfo: { key: string; name: string; role: string | null }[] = []

  sorted.forEach((node) => {
    const step   = (node.data as { step: ProcessStepRich }).step
    const person = step?.persons?.[0]
    const key    = person?.id ?? person?.person_name ?? '__unassigned__'
    const name   = person?.person_name ?? 'Sin asignar'
    const role   = person?.person_role ?? null
    if (!laneMap.has(key)) {
      laneMap.set(key, laneInfo.length)
      laneInfo.push({ key, name, role })
    }
  })

  // ── Pasada 2: Compute node heights + max per lane ──────────────────────────
  const nodeHeights  = new Map<string, number>()  // nodeId → h
  const laneMaxNodeH = new Map<string, number>()  // laneKey → max h

  sorted.forEach((node, i) => {
    const step   = (node.data as { step: ProcessStepRich }).step
    const dur    = durations[i]
    const person = step?.persons?.[0]
    const key    = person?.id ?? person?.person_name ?? '__unassigned__'

    const frac = dur > 0 ? (dur - minDur) / durSpan : 0
    const h    = node.type === 'decisionNode'
      ? 96
      : (dur > 0 ? Math.round(MIN_NODE_H + frac * (MAX_NODE_H - MIN_NODE_H)) : MIN_NODE_H)

    nodeHeights.set(node.id, h)
    laneMaxNodeH.set(key, Math.max(laneMaxNodeH.get(key) ?? 0, h))
  })

  // ── Pasada 3: Per-lane heights + cumulative Y offsets ──────────────────────
  const laneHeights: number[] = laneInfo.map(lane =>
    Math.max(MIN_LANE_H, (laneMaxNodeH.get(lane.key) ?? MIN_NODE_H) + LANE_PADDING)
  )
  const laneTopY: number[] = laneInfo.map((_, idx) =>
    laneHeights.slice(0, idx).reduce((s, h) => s + h, 0)
  )

  // ── Pasada 4: Position nodes ───────────────────────────────────────────────
  let x    = STEP_START_X
  let maxX = STEP_START_X
  const positionedById = new Map<string, Node>()

  sorted.forEach((node, i) => {
    const step    = (node.data as { step: ProcessStepRich }).step
    const dur     = durations[i]
    const person  = step?.persons?.[0]
    const key     = person?.id ?? person?.person_name ?? '__unassigned__'
    const laneIdx = laneMap.get(key) ?? 0

    const wait = i > 0 && mode === 'asis' ? Number(step?.wait_time_minutes ?? 0) : 0
    const gap  = i === 0 ? 0 : waitGap(wait)
    x += gap

    const totalMinutes = dur + (mode === 'asis' ? Number(step?.wait_time_minutes ?? 0) : 0)
    const isCrit = node.type !== 'decisionNode' && totalMinutes > CRITICAL_MINUTES
    const baseW  = node.type === 'decisionNode' ? 96 : nodeWidth(dur, scale)
    const w      = isCrit ? Math.min(MAX_NODE_W, Math.round(baseW * 1.15)) : baseW

    const h     = nodeHeights.get(node.id) ?? MIN_NODE_H
    const laneH = laneHeights[laneIdx]
    const nodeY = laneTopY[laneIdx] + Math.round((laneH - h) / 2)

    positionedById.set(node.id, {
      ...node,
      position: { x, y: nodeY },
      data: {
        ...node.data,
        nodeWidth: w,
        nodeHeight: h,
        waitGapPx: gap,
        waitMinutes: wait,
      },
    })

    maxX = Math.max(maxX, x + w)
    x += w + MIN_GAP
  })

  // Build lane background + label nodes with dynamic heights
  const totalWidth = maxX + 40
  const laneNodes: Node[] = laneInfo.map((lane, idx) => ({
    id: `__lane__${lane.key}`,
    type: 'laneNode',
    position: { x: 0, y: laneTopY[idx] },
    draggable: false,
    selectable: false,
    focusable: false,
    zIndex: -1,
    data: {
      personName:  lane.name,
      personRole:  lane.role,
      laneIndex:   idx,
      laneHeight:  laneHeights[idx],
      labelWidth:  LANE_LABEL_W,
      totalWidth,
      isLast: idx === laneInfo.length - 1,
    },
  }))

  const stepNodes = nodes.map(n => positionedById.get(n.id) ?? n)
  return [...laneNodes, ...stepNodes]
}

// ── Legacy export (kept for any references) ───────────────────────────────────

/** @deprecated Use applyTimelineLayout. Kept to avoid import errors during migration. */
export const FLOW_NODE_WIDTH  = 240
export const FLOW_NODE_HEIGHT = 120
export function calcNodeHeight(totalMinutes: number): number {
  return Math.min(300, Math.max(100, 100 + totalMinutes * 0.5))
}
