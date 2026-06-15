import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { AppShell } from '@/components/layout/AppShell'
import LoginPage from '@/pages/auth/LoginPage'
import CompanyList from '@/pages/admin/companies/CompanyList'
import CompanyForm from '@/pages/admin/companies/CompanyForm'
import CompanyDetail from '@/pages/admin/companies/CompanyDetail'
import DiagnosticForm from '@/pages/admin/diagnostics/DiagnosticForm'
import ProcessEditor from '@/pages/admin/processes/ProcessEditor'
import ExplorerPage from '@/pages/client/explorer/ExplorerPage'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore()
  return user?.role === 'admin' ? <>{children}</> : <Navigate to="/client/explorer" replace />
}

function RootRedirect() {
  const { isAuthenticated, user } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return user?.role === 'admin'
    ? <Navigate to="/admin/companies" replace />
    : <Navigate to="/client/explorer" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        {/* Admin */}
        <Route
          path="/admin/companies"
          element={<RequireAdmin><CompanyList /></RequireAdmin>}
        />
        <Route
          path="/admin/companies/new"
          element={<RequireAdmin><CompanyForm /></RequireAdmin>}
        />
        <Route
          path="/admin/companies/:id"
          element={<RequireAdmin><CompanyDetail /></RequireAdmin>}
        />
        <Route
          path="/admin/diagnostics/:id"
          element={<RequireAdmin><DiagnosticForm /></RequireAdmin>}
        />
        <Route
          path="/admin/diagnostics/:diagnosticId/processes/:processId"
          element={<RequireAdmin><ProcessEditor /></RequireAdmin>}
        />

        {/* Cliente */}
        <Route path="/client/explorer" element={<ExplorerPage />} />
      </Route>

      <Route path="/" element={<RootRedirect />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
