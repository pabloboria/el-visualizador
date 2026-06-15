interface HeaderProps {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}

export function Header({ title, subtitle, actions }: HeaderProps) {
  return (
    <header className="bg-surface-0 border-b border-border-subtle px-8 py-5 flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold text-ink tracking-tight">{title}</h2>
        {subtitle && (
          <p className="text-xs text-ink-tertiary mt-0.5 tracking-wide">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  )
}

