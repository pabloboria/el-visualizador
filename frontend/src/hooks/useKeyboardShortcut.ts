import { useEffect, useRef } from 'react'

export interface ShortcutConfig {
  key: string
  ctrlOrMeta?: boolean  // Ctrl en Windows/Linux O Cmd en Mac
  ctrl?: boolean
  meta?: boolean
  shift?: boolean
  alt?: boolean
  preventDefault?: boolean
  stopPropagation?: boolean
  enabled?: boolean
}

export function useKeyboardShortcut(
  config: ShortcutConfig | ShortcutConfig[],
  handler: (e: KeyboardEvent) => void
): void {
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  useEffect(() => {
    const configs = Array.isArray(config) ? config : [config]

    const onKeyDown = (e: KeyboardEvent) => {
      for (const c of configs) {
        if (c.enabled === false) continue
        if (e.key !== c.key) continue
        if (c.ctrlOrMeta && !(e.ctrlKey || e.metaKey)) continue
        if (c.ctrl === true && !e.ctrlKey) continue
        if (c.meta === true && !e.metaKey) continue
        if (c.shift === true && !e.shiftKey) continue
        if (c.alt === true && !e.altKey) continue

        const hasModifier = c.ctrlOrMeta || c.ctrl || c.meta || c.shift || c.alt
        if (c.preventDefault !== false && hasModifier) e.preventDefault()
        if (c.stopPropagation) e.stopPropagation()

        handlerRef.current(e)
        return
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [config]) // eslint-disable-line react-hooks/exhaustive-deps
}
