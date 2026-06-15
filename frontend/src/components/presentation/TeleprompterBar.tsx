import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface TeleprompterBarProps {
  text: string
  visible: boolean
}

const DEFAULT_SPEED = 40   // pixels per second
const MIN_SPEED     = 10
const MAX_SPEED     = 120
const SPEED_STEP    = 10

export function TeleprompterBar({ text, visible }: TeleprompterBarProps) {
  const [speed,   setSpeed]   = useState(DEFAULT_SPEED)
  const [paused,  setPaused]  = useState(false)
  const [offset,  setOffset]  = useState(0)
  const rafRef    = useRef<number>()
  const lastTs    = useRef<number>()
  const textRef   = useRef<HTMLSpanElement>(null)

  // Reset scroll when text changes
  useEffect(() => { setOffset(0); lastTs.current = undefined }, [text])

  useEffect(() => {
    if (!visible || paused || !text) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      return
    }
    const textEl = textRef.current
    if (!textEl) return

    const tick = (ts: number) => {
      if (lastTs.current !== undefined) {
        const dt = (ts - lastTs.current) / 1000
        setOffset(prev => {
          const maxScroll = Math.max(0, textEl.scrollWidth - textEl.parentElement!.clientWidth + 48)
          if (prev >= maxScroll) return 0   // loop
          return prev + speed * dt
        })
      }
      lastTs.current = ts
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [visible, paused, speed, text])

  // Hotkeys: +/- speed, space pause
  useEffect(() => {
    if (!visible) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') { e.stopPropagation(); setSpeed(s => Math.min(MAX_SPEED, s + SPEED_STEP)) }
      if (e.key === '-')                  { e.stopPropagation(); setSpeed(s => Math.max(MIN_SPEED, s - SPEED_STEP)) }
      if (e.key === 'p' || e.key === 'P') { e.stopPropagation(); setPaused(v => !v) }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [visible])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0, 0, 0.2, 1] }}
          className="absolute bottom-0 left-0 right-0 z-50 flex items-center gap-3"
          style={{
            background: 'rgba(5, 10, 22, 0.95)',
            backdropFilter: 'blur(12px)',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            padding: '10px 20px',
            height: 48,
          }}
          onClick={() => setPaused(v => !v)}
        >
          {/* Speed indicator */}
          <span className="text-white/25 text-[9px] font-semibold tracking-widest uppercase shrink-0">
            ×{(speed / DEFAULT_SPEED).toFixed(1)}
          </span>

          {/* Scrolling text */}
          <div className="flex-1 overflow-hidden relative" style={{ maskImage: 'linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)' }}>
            <span
              ref={textRef}
              className="whitespace-nowrap text-white/75 text-sm font-light inline-block"
              style={{ transform: `translateX(-${offset}px)`, transition: 'none', letterSpacing: '0.01em' }}
            >
              {text}
            </span>
          </div>

          {/* Pause indicator */}
          {paused && (
            <span className="text-amber-400/70 text-[9px] font-bold tracking-widest uppercase shrink-0">⏸ P</span>
          )}

          {/* Speed controls hint */}
          <span className="text-white/15 text-[9px] tracking-widest uppercase shrink-0 hidden lg:block">
            +/− velocidad · P pausa
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
