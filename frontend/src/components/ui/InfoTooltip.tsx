import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface InfoTooltipProps {
  text: string
  side?: 'top' | 'right' | 'bottom' | 'left'
}

export function InfoTooltip({ text, side = 'top' }: InfoTooltipProps) {
  const [visible, setVisible] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)

  // Cerrar al hacer clic fuera
  useEffect(() => {
    if (!visible) return
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setVisible(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [visible])

  const positionClasses: Record<string, string> = {
    top:    'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left:   'right-full top-1/2 -translate-y-1/2 mr-2',
    right:  'left-full top-1/2 -translate-y-1/2 ml-2',
  }

  const initialMotion: Record<string, object> = {
    top:    { opacity: 0, scale: 0.92, y: 4 },
    bottom: { opacity: 0, scale: 0.92, y: -4 },
    left:   { opacity: 0, scale: 0.92, x: 4 },
    right:  { opacity: 0, scale: 0.92, x: -4 },
  }

  return (
    <span ref={ref} className="relative inline-flex items-center">
      <button
        type="button"
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        onClick={() => setVisible(v => !v)}
        className="w-3.5 h-3.5 rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-colors flex items-center justify-center text-[9px] font-bold leading-none select-none"
        aria-label="Información"
      >
        i
      </button>

      <AnimatePresence>
        {visible && (
          <motion.span
            initial={initialMotion[side] as any}
            animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
            exit={initialMotion[side] as any}
            transition={{ duration: 0.18, ease: [0, 0, 0.2, 1] }}
            className={`absolute ${positionClasses[side]} z-50 w-52 bg-slate-900 text-white text-xs rounded-xl p-3 shadow-xl pointer-events-none`}
            style={{ lineHeight: '1.5', display: 'block' }}
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
