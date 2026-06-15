import { NavLink, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { useAuthStore } from '@/store/authStore'
import { useUIStore } from '@/store/uiStore'
import { useBrandingStore } from '@/store/brandingStore'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { CostTicker } from '@/components/CostTicker'

interface NavItem {
  label: string
  to: string
  adminOnly?: boolean
  clientOnly?: boolean
}

const navItems: NavItem[] = [
  { label: 'Empresas',       to: '/admin/companies',  adminOnly: true  },
  { label: 'Mi Diagnóstico', to: '/client/explorer',  clientOnly: true },
]

export function Sidebar() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const { tickerCost } = useUIStore()
  const { displayName } = useBrandingStore()

  const items = navItems.filter((item) => {
    if (item.adminOnly)  return user?.role === 'admin'
    if (item.clientOnly) return user?.role === 'client'
    return true
  })

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="w-64 h-full bg-primary flex flex-col">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/[0.08] flex items-center gap-3">
        <BrandLogo size="sm" variant="on-dark" />
        <div>
          <h1 className="text-white font-semibold text-sm leading-tight tracking-tight">
            {displayName}
          </h1>
          <p className="text-white/40 text-2xs uppercase tracking-label">
            Apralize Innovations
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              clsx(
                'relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-normal',
                isActive
                  ? 'bg-white/[0.12] text-white'
                  : 'text-white/60 hover:bg-white/[0.08] hover:text-white/90'
              )
            }
          >
            {({ isActive }) => (
              <>
                {/* Accent bar indicador izquierdo (McKinsey-style) */}
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] bg-accent rounded-r-full" />
                )}
                <span className="pl-1">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Cost ticker — visible cuando hay coste activo (vista cliente) */}
      {tickerCost > 0 && (
        <div className="px-3 pb-2">
          <CostTicker annualCost={tickerCost} />
        </div>
      )}

      {/* User section */}
      <div className="px-4 py-5 border-t border-white/[0.08]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white/[0.15] flex items-center justify-center text-white text-xs font-semibold shrink-0">
            {user?.full_name?.[0] ?? user?.email?.[0] ?? '?'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white/90 text-xs font-medium break-words">
              {user?.full_name ?? user?.email}
            </p>
            <p className="text-white/40 text-2xs uppercase tracking-label mt-0.5">
              {user?.role}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="text-white/40 hover:text-white/80 transition-normal p-1 rounded shrink-0"
            title="Cerrar sesión"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  )
}
