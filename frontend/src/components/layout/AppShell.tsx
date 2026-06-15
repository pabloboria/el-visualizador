import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Sidebar } from './Sidebar'
import { useUIStore } from '@/store/uiStore'
import { useAuthStore } from '@/store/authStore'
import { useBrandingStore } from '@/store/brandingStore'
import { companiesApi } from '@/api/apiClient'
import { BrandingTester } from '@/components/dev/BrandingTester'

export function AppShell() {
  const warRoomMode    = useUIStore(s => s.warRoomMode)
  const sidebarPeek   = useUIStore(s => s.sidebarPeek)
  const setSidebarPeek = useUIStore(s => s.setSidebarPeek)
  const user = useAuthStore(s => s.user)
  const { applyBranding } = useBrandingStore()

  useEffect(() => {
    if (!user?.company_id) return
    companiesApi.get(user.company_id).then(({ data }) => applyBranding(data)).catch(() => {})
  }, [user?.company_id])

  return (
    <div className="flex h-screen bg-surface-1 overflow-hidden">
      <motion.div
        className="shrink-0"
        animate={{
          opacity: warRoomMode && !sidebarPeek ? 0 : 1,
          x:       warRoomMode && !sidebarPeek ? -20 : 0,
        }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        style={{
          zIndex:        sidebarPeek ? 50 : undefined,
          pointerEvents: warRoomMode && !sidebarPeek ? 'none' : undefined,
          boxShadow:     sidebarPeek ? 'var(--shadow-xl, 0 20px 60px rgba(0,0,0,0.18))' : undefined,
          position:      sidebarPeek ? 'relative' : undefined,
        }}
        onMouseEnter={() => warRoomMode && setSidebarPeek(true)}
        onMouseLeave={() => setSidebarPeek(false)}
      >
        <Sidebar />
      </motion.div>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
      <BrandingTester />
    </div>
  )
}
