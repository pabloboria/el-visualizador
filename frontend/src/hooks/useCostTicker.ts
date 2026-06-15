import { useEffect, useRef, useState } from 'react'

/** Tick every N ms — fine enough for smooth animation, cheap enough for 8h meetings */
const TICK_MS = 100

/**
 * Runs a live cost accumulator from the moment it mounts.
 * @param annualCost  Total annual inefficiency cost (€)
 * @returns { accumulated, elapsed, costPerSecond }
 */
const STORAGE_KEY = 'cost-ticker-start'

export function useCostTicker(annualCost: number) {
  const startRef = useRef<number>(Date.now())
  const [elapsed, setElapsed] = useState(0) // seconds

  useEffect(() => {
    // Persist start time in localStorage so page refreshes don't reset the counter.
    // Only cleared on logout (see authStore).
    const stored = localStorage.getItem(STORAGE_KEY)
    const startTime = stored ? Number(stored) : Date.now()
    if (!stored) localStorage.setItem(STORAGE_KEY, String(startTime))

    startRef.current = startTime
    setElapsed((Date.now() - startTime) / 1000) // sync immediately on mount

    const id = setInterval(() => {
      setElapsed((Date.now() - startRef.current) / 1000)
    }, TICK_MS)
    return () => clearInterval(id)
  }, [])

  // 52 weeks × 5 days × 8 h × 3600 s = 7 488 000 working seconds per year
  const costPerSecond = (annualCost ?? 0) / 7_488_000
  const accumulated  = elapsed * costPerSecond

  return { accumulated, elapsed, costPerSecond }
}
