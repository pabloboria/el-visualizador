/**
 * SlideWrapper — plantilla Big Four para slides de contenido.
 *
 * Proporciona los márgenes, header y footer estándar de consultoría
 * que diferencian un slide bien diseñado de un simple tab embebido.
 */

interface SlideWrapperProps {
  /** Título del slide, visible en el header izquierdo */
  title: string
  /** Subtítulo / contexto (nombre de empresa, diagnóstico...) */
  subtitle?: string
  /** Número de slide actual (1-based) */
  slideNumber: number
  /** Total de slides en la presentación */
  totalSlides: number
  /** Contenido del slide */
  children: React.ReactNode
  /** Fondo del área de contenido (por defecto surface-1) */
  contentBg?: string
}

const CURRENT_YEAR = new Date().getFullYear()

export function SlideWrapper({
  title,
  subtitle,
  slideNumber,
  totalSlides,
  children,
  contentBg = 'var(--color-surface-1)',
}: SlideWrapperProps) {
  return (
    <div className="flex flex-col h-full" style={{ background: contentBg }}>
      {/* ── Slide header ─────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center justify-between px-10 py-4 bg-surface-0 border-b border-border-subtle">
        <div>
          {subtitle && (
            <p className="label mb-0.5">{subtitle}</p>
          )}
          <h2 className="text-sm font-semibold text-ink tracking-tight">{title}</h2>
        </div>

        {/* Número de slide */}
        <div className="flex items-center gap-1.5">
          <span className="text-2xs font-semibold tabular-nums text-ink-tertiary">
            {String(slideNumber).padStart(2, '0')}
          </span>
          <span className="text-ink-disabled text-2xs">/</span>
          <span className="text-2xs text-ink-disabled tabular-nums">
            {String(totalSlides).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* ── Contenido ────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-auto">
        {children}
      </div>

      {/* ── Footer confidencial ──────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center justify-between px-10 py-2.5 bg-surface-0 border-t border-border-subtle">
        <p className="text-2xs text-ink-disabled tracking-label uppercase">
          Confidencial · Apralize Innovations
        </p>
        <p className="text-2xs text-ink-disabled">
          © {CURRENT_YEAR} · Diagnóstico de Procesos
        </p>
      </div>
    </div>
  )
}
