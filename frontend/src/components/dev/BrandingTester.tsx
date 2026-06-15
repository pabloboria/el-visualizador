import { useState } from 'react'
import { useBrandingStore } from '@/store/brandingStore'

export function BrandingTester() {
  const { primaryColor, accentColor, logoUrl, displayName, applyBranding, resetBranding } = useBrandingStore()
  const [open, setOpen] = useState(false)

  const [primary, setPrimary] = useState(primaryColor)
  const [accent, setAccent]   = useState(accentColor)
  const [logo, setLogo]       = useState(logoUrl ?? '')

  const apply = (overrides: { primary?: string; accent?: string; logo?: string }) => {
    const next = {
      primary_color: overrides.primary ?? primary,
      accent_color:  overrides.accent  ?? accent,
      logo_url:      (overrides.logo   ?? logo) || null,
      name:          displayName,
    }
    applyBranding(next)
  }

  const handlePrimary = (val: string) => { setPrimary(val); apply({ primary: val }) }
  const handleAccent  = (val: string) => { setAccent(val);  apply({ accent:  val }) }
  const handleLogo    = (val: string) => { setLogo(val);    apply({ logo:    val }) }

  const handleReset = () => {
    resetBranding()
    setPrimary('#1E3A5F')
    setAccent('#3B82F6')
    setLogo('')
  }

  return (
    <div className="fixed bottom-4 right-4 z-[9999] font-mono text-xs">
      {/* Toggle pill */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full shadow-lg border border-white/20 text-white text-[11px] font-semibold tracking-wide select-none"
        style={{ background: primary }}
      >
        <span style={{ background: accent, width: 8, height: 8, borderRadius: '50%', display: 'inline-block' }} />
        DEV · Branding
        <span className="opacity-60">{open ? '▲' : '▼'}</span>
      </button>

      {/* Panel */}
      {open && (
        <div className="mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100" style={{ background: primary }}>
            <span className="text-white text-[11px] font-bold tracking-widest uppercase">Branding Tester</span>
            <button onClick={handleReset} className="text-white/70 hover:text-white text-[10px] underline underline-offset-2">
              Reset
            </button>
          </div>

          <div className="p-4 space-y-4">
            {/* Primary color */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">
                Color primario
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={primary}
                  onChange={(e) => handlePrimary(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer p-0.5 flex-shrink-0"
                />
                <div className="flex-1">
                  <input
                    type="text"
                    value={primary}
                    onChange={(e) => handlePrimary(e.target.value)}
                    maxLength={7}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1"
                    style={{ '--tw-ring-color': accent } as React.CSSProperties}
                    placeholder="#1E3A5F"
                  />
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {['#1E3A5F', '#7C3AED', '#065F46', '#9F1239', '#92400E'].map((c) => (
                      <button
                        key={c}
                        onClick={() => handlePrimary(c)}
                        title={c}
                        className="w-5 h-5 rounded border border-slate-200 flex-shrink-0 hover:scale-110 transition-transform"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Accent color */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">
                Color de acento
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => handleAccent(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer p-0.5 flex-shrink-0"
                />
                <div className="flex-1">
                  <input
                    type="text"
                    value={accent}
                    onChange={(e) => handleAccent(e.target.value)}
                    maxLength={7}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1"
                    placeholder="#3B82F6"
                  />
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444'].map((c) => (
                      <button
                        key={c}
                        onClick={() => handleAccent(c)}
                        title={c}
                        className="w-5 h-5 rounded border border-slate-200 flex-shrink-0 hover:scale-110 transition-transform"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Logo URL */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">
                URL del logo
              </label>
              <input
                type="url"
                value={logo}
                onChange={(e) => handleLogo(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1"
                placeholder="https://…/logo.png"
              />
              {logo && (
                <div className="mt-2 flex items-center gap-2 p-2 bg-slate-50 rounded-lg">
                  <img src={logo} alt="preview" className="w-8 h-8 object-contain rounded" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                  <span className="text-[10px] text-slate-400 break-all">{logo}</span>
                </div>
              )}
            </div>

            {/* Live preview strip */}
            <div className="border-t border-slate-100 pt-3">
              <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-2">Vista previa en vivo</p>
              <div className="flex items-center gap-2 p-3 rounded-xl" style={{ background: primary }}>
                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style={{ background: 'rgba(255,255,255,0.15)' }}>
                  {displayName[0]?.toUpperCase() ?? 'V'}
                </div>
                <span className="text-white text-xs font-semibold flex-1 truncate">{displayName}</span>
                <div className="w-2.5 h-full self-stretch rounded-full" style={{ background: accent }} />
              </div>
              <div className="flex gap-2 mt-2">
                <button className="flex-1 py-1.5 rounded-lg text-white text-[11px] font-semibold" style={{ background: primary }}>
                  Primario
                </button>
                <button className="flex-1 py-1.5 rounded-lg text-white text-[11px] font-semibold" style={{ background: accent }}>
                  Acento
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
