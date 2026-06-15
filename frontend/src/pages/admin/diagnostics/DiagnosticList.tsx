import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { diagnosticsApi } from '@/api/apiClient'
import type { Diagnostic } from '@/types'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { formatCurrency } from '@/utils/format'
import { useToast } from '@/components/ui/ToastContext'
import { EmptyState, EmptyDataIcon } from '@/components/ui/EmptyState'

const statusStyles: Record<Diagnostic['status'], string> = {
  draft:       'bg-slate-100 text-slate-600 focus:ring-slate-300',
  in_progress: 'bg-amber-100 text-amber-700 focus:ring-amber-300',
  completed:   'bg-emerald-100 text-emerald-700 focus:ring-emerald-300',
  presented:   'bg-blue-100 text-blue-700 focus:ring-blue-300',
}

export default function DiagnosticList() {
  const { toast } = useToast()
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null)

  const handleStatusChange = async (id: string, newStatus: Diagnostic['status']) => {
    setUpdatingStatus(id)
    try {
      await diagnosticsApi.update(id, { status: newStatus })
      setDiagnostics(prev => prev.map(d => d.id === id ? { ...d, status: newStatus } : d))
      toast('Estado actualizado', 'success')
    } catch {
      toast('Error al actualizar el estado', 'error')
    } finally {
      setUpdatingStatus(null)
    }
  }

  useEffect(() => {
    diagnosticsApi.list()
      .then(({ data }) => setDiagnostics(data))
      .catch(() => toast('Error al cargar los diagnósticos. Recarga la página.', 'error'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <Header
        title="Diagnósticos"
        subtitle="Gestiona todos los diagnósticos de cliente"
        actions={
          <Link to="/admin/diagnostics/new">
            <Button>+ Nuevo diagnóstico</Button>
          </Link>
        }
      />

      <div className="p-8">
        {loading ? (
          <div className="text-center py-16 text-slate-400">Cargando...</div>
        ) : diagnostics.length === 0 ? (
          <EmptyState
            icon={<EmptyDataIcon />}
            title="No hay diagnósticos aún"
            description="Creá el primer diagnóstico para empezar a trabajar con un cliente."
            action={
              <Link to="/admin/diagnostics/new">
                <Button>Crear el primero</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4">
            {diagnostics.map((d, i) => {
              return (
                <motion.div
                  key={d.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 flex items-center gap-6 hover:shadow-md transition-shadow"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-semibold text-[#1E293B]">{d.name}</h3>
                      <select
                        value={d.status}
                        disabled={updatingStatus === d.id}
                        onChange={e => handleStatusChange(d.id, e.target.value as Diagnostic['status'])}
                        className={`text-xs font-medium rounded-full px-3 py-1 border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 transition-opacity ${statusStyles[d.status] ?? statusStyles.draft} ${updatingStatus === d.id ? 'opacity-50 cursor-wait' : ''}`}
                      >
                        <option value="draft">Borrador</option>
                        <option value="in_progress">En progreso</option>
                        <option value="completed">Completado</option>
                        <option value="presented">Presentado</option>
                      </select>
                    </div>
                    <p className="text-sm text-slate-500">
                      Coste detectado:{' '}
                      <span className="font-medium text-red-600">
                        {formatCurrency(d.total_inefficiency_cost ?? 0)}
                      </span>
                      {d.total_savings_potential ? (
                        <> · Ahorro potencial:{' '}
                          <span className="font-medium text-emerald-600">
                            {formatCurrency(d.total_savings_potential)}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link to={`/admin/diagnostics/${d.id}`}>
                      <Button variant="secondary" size="sm">Editar</Button>
                    </Link>
                    <Link to={`/client/explorer?diagnostic=${d.id}`}>
                      <Button variant="ghost" size="sm">Vista cliente</Button>
                    </Link>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
