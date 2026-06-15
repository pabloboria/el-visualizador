import { useEffect, useRef, useState } from 'react'

/**
 * Hook para animar un número de 0 al valor objetivo.
 * Usa un easing spring-like con micro-overshoot para sensación premium.
 * Duración optimizada a 1200ms (más snappy que 1500ms).
 */

function springEase(t: number): number {
  // Desacelera rápido, ligero overshoot en ~0.85 y settle
  if (t >= 1) return 1
  if (t < 0.85) {
    return 1 - Math.pow(1 - t / 0.85, 3) * 1.04
  }
  // Settle: overshoot se cancela suavemente
  const s = (t - 0.85) / 0.15
  return 1 + (1 - s) * (1 - s) * (-0.04)
}

export function useCountUp(
  end: number,
  duration = 1200,
  startOnMount = true
): number {
  const [value, setValue] = useState(0)
  const frameRef = useRef<number>()
  const startTimeRef = useRef<number>()

  useEffect(() => {
    if (!startOnMount) return
    startTimeRef.current = undefined
    setValue(0)

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) startTimeRef.current = timestamp
      const elapsed = timestamp - startTimeRef.current
      const progress = Math.min(elapsed / duration, 1)
      const eased = springEase(progress)
      setValue(eased * end)
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate)
      } else {
        setValue(end) // asegurar valor exacto al final
      }
    }

    frameRef.current = requestAnimationFrame(animate)
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
    }
  }, [end, duration, startOnMount])

  return value
}
